import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { computeFeePaise, HACKATHON, isRegistrationClosed, registrationClosedMessage } from './domain/hackathon.js';
import { createDatabase } from './lib/database.js';
import { AppError, withAppErrors } from './lib/errors.js';
import { assertNotRegistered } from './registrationRepository.js';
import { authenticate } from './supabaseAuth.js';

export const HACKATHON_EVENT_ID = HACKATHON.eventId;
export const FEE_PER_PARTICIPANT_INR = HACKATHON.feePerParticipantInr;
export const computeHackathonFeePaise = computeFeePaise;
export const isHackathonRegistrationClosed = isRegistrationClosed;

function getRazorpayCredentials(env = process.env) {
  const keyId = (env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
}

/** Returns null when the server has no Razorpay keys. */
export function createRazorpayClient(env = process.env) {
  const { keyId, keySecret } = getRazorpayCredentials(env);
  return keyId && keySecret ? new Razorpay({ key_id: keyId, key_secret: keySecret }) : null;
}

/** Compares an HMAC-SHA256 signature without revealing, through timing, how much of it matched. */
export function isValidHmac({ payload, signature, secret }) {
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payload).digest('hex'), 'utf8');
  const received = Buffer.from(String(signature || '').trim(), 'utf8');
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

export const createRazorpayOrder = withAppErrors(async ({
  body = {},
  authHeader = '',
  env = process.env,
  razorpayClient = null,
  now = new Date(),
}) => {
  const { user, token } = await authenticate(authHeader, env, 'Authentication required before creating a payment order.');

  if (isRegistrationClosed(env, now)) throw new AppError(400, registrationClosedMessage(env));

  // The fee always comes from the team size. Any amount sent by the browser is ignored.
  const teamSize = Number(body?.teamSize);
  const amount = computeFeePaise(teamSize);
  if (!amount) throw new AppError(400, 'Team size must be between 2 and 4 participants.');

  const client = razorpayClient || createRazorpayClient(env);
  if (!client) throw new AppError(503, 'Online payment is not available right now.');

  // Never take money from someone who is already registered.
  await assertNotRegistered(createDatabase(env, { userToken: token }), user);

  try {
    const order = await client.orders.create({
      amount,
      currency: 'INR',
      receipt: String(body?.receipt || `tk_${Date.now()}`).trim().slice(0, 40),
      notes: { user_id: user.id, event_id: HACKATHON.eventId, team_size: String(teamSize) },
    });
    return {
      statusCode: 200,
      body: {
        ok: true,
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: getRazorpayCredentials(env).keyId,
      },
    };
  } catch (error) {
    console.error('[Razorpay Create Order Error]', error);
    if (Number(error?.statusCode) === 401) {
      throw new AppError(502, 'Payment gateway authentication failed. Please contact support.');
    }
    throw new AppError(500, 'Unable to initialize payment order. Please try again.');
  }
});

export function verifyRazorpaySignature({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  env = process.env,
}) {
  const orderId = String(razorpay_order_id || '').trim();
  const paymentId = String(razorpay_payment_id || '').trim();
  const signature = String(razorpay_signature || '').trim();

  if (!orderId || !paymentId || !signature) {
    return { valid: false, statusCode: 400, error: 'Missing required payment verification fields.' };
  }
  const { keySecret } = getRazorpayCredentials(env);
  if (!keySecret) {
    return { valid: false, statusCode: 503, error: 'Online payment is not available right now.' };
  }
  if (!isValidHmac({ payload: `${orderId}|${paymentId}`, signature, secret: keySecret })) {
    return { valid: false, statusCode: 400, error: 'Payment signature verification failed.' };
  }
  return { valid: true, statusCode: 200 };
}

export async function verifyRazorpayOrderAndPayment({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  userId,
  teamSize,
  env = process.env,
  razorpayClient = null,
}) {
  const sigCheck = verifyRazorpaySignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature, env });
  if (!sigCheck.valid) return sigCheck;

  const invalid = (statusCode, error) => ({ valid: false, statusCode, error });

  const expectedAmountPaise = computeFeePaise(teamSize);
  if (!expectedAmountPaise) return invalid(400, 'Invalid team size for payment verification.');

  const client = razorpayClient || createRazorpayClient(env);
  if (!client) return invalid(503, 'Online payment is not available right now.');

  try {
    const order = await client.orders.fetch(String(razorpay_order_id).trim());
    if (!order || order.currency !== 'INR' || Number(order.amount) !== expectedAmountPaise) {
      return invalid(400, 'Payment order amount or currency does not match registration fee.');
    }
    // Every order we create carries both notes, so an order without them is not one of ours.
    if (!userId || order.notes?.user_id !== userId) {
      return invalid(403, 'This payment order belongs to a different account.');
    }
    if (order.notes?.event_id !== HACKATHON.eventId) {
      return invalid(400, `This payment order is not for ${HACKATHON.title}.`);
    }

    let payment = await client.payments.fetch(String(razorpay_payment_id).trim());
    if (!payment || payment.order_id !== order.id) return invalid(400, 'Payment does not belong to this order.');

    if (payment.status === 'authorized') {
      try {
        payment = await client.payments.capture(payment.id, expectedAmountPaise, 'INR');
      } catch (error) {
        // Razorpay may have captured it in the meantime. Its current status decides.
        console.error('[Razorpay Capture Error]', error);
        payment = await client.payments.fetch(payment.id);
      }
    }
    if (payment.status !== 'captured') {
      return invalid(400, 'Payment is not captured yet. Please complete payment or wait for confirmation.');
    }

    return {
      valid: true,
      statusCode: 200,
      paymentId: payment.id,
      orderId: order.id,
      amountPaise: Number(order.amount),
    };
  } catch (error) {
    console.error('[Razorpay Order/Payment Fetch Error]', error);
    return invalid(502, 'Unable to confirm payment status with Razorpay. Please retry.');
  }
}

export async function handleVerifyRazorpayPayment({ body = {}, env = process.env }) {
  const verification = verifyRazorpaySignature({ ...body, env });
  if (!verification.valid) {
    return { statusCode: verification.statusCode, body: { ok: false, verified: false, error: verification.error } };
  }
  return {
    statusCode: 200,
    body: {
      ok: true,
      verified: true,
      order_id: String(body.razorpay_order_id).trim(),
      payment_id: String(body.razorpay_payment_id).trim(),
    },
  };
}
