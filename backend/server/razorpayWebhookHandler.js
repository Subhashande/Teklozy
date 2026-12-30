import { HACKATHON } from './domain/hackathon.js';
import { createDatabase } from './lib/database.js';
import { AppError, withAppErrors } from './lib/errors.js';
import { createRazorpayClient, isValidHmac } from './razorpayHandler.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IGNORED = Object.freeze({ statusCode: 200, body: { ok: true, ignored: true } });

export function verifyRazorpayWebhookSignature({ rawBody, signature, env = process.env }) {
  const secret = (env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return Boolean(secret && signature) && isValidHmac({ payload: rawBody, signature, secret });
}

/**
 * payment.captured and payment.failed carry only the payment, and who paid is written on the
 * order. The payment has notes too, but those come from the browser and cannot be trusted.
 */
async function getOrder(payload, env, razorpayClient) {
  const included = payload?.order?.entity;
  if (included) return included;

  const client = razorpayClient || createRazorpayClient(env);
  // Any non-2xx answer makes Razorpay send the event again later.
  if (!client) throw new AppError(503, 'Webhook processing is temporarily unavailable.');
  try {
    return await client.orders.fetch(payload.payment.entity.order_id);
  } catch (error) {
    if (Number(error?.statusCode) === 400) return null; // Not an order of this account.
    console.error('[Razorpay Webhook] order lookup failed', error);
    throw new AppError(503, 'Could not read the payment order.');
  }
}

export const handleRazorpayWebhook = withAppErrors(async ({
  rawBody,
  signature,
  env = process.env,
  razorpayClient = null,
}) => {
  if (!(env.RAZORPAY_WEBHOOK_SECRET || '').trim()) {
    throw new AppError(503, 'Webhook verification is temporarily unavailable.');
  }
  if (!verifyRazorpayWebhookSignature({ rawBody, signature, env })) {
    throw new AppError(400, 'Invalid webhook signature.');
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    throw new AppError(400, 'Invalid JSON webhook payload.');
  }

  const payment = event?.payload?.payment?.entity;
  if (!payment?.id || !payment.order_id) return IGNORED;

  const order = await getOrder(event.payload, env, razorpayClient);
  const userId = String(order?.notes?.user_id || '');
  if (order?.notes?.event_id !== HACKATHON.eventId || !UUID.test(userId)) return IGNORED;

  await createDatabase(env).rpc('record_hackathon_payment', {
    p: {
      payment_id: payment.id,
      order_id: payment.order_id,
      user_id: userId,
      amount: Number(payment.amount || 0),
      status: String(payment.status || 'created'),
      event: String(event.event || ''),
    },
  });
  return { statusCode: 200, body: { ok: true } };
});
