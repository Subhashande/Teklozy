import crypto from 'node:crypto';
import Razorpay from 'razorpay';

function getRazorpayCredentials(env = process.env) {
  const keyId = (env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
}

export async function createRazorpayOrder({ body = {}, env = process.env, razorpayClient = null }) {
  const rawAmount = Number(body?.amount);
  if (!Number.isFinite(rawAmount) || rawAmount < 100) {
    return {
      statusCode: 400,
      body: {
        ok: false,
        error: 'Invalid amount. Minimum order amount is 100 paise (₹1.00).',
      },
    };
  }

  const amount = Math.round(rawAmount);
  const currency = String(body?.currency || 'INR').trim().toUpperCase() || 'INR';
  const receipt = String(body?.receipt || `rcpt_${Date.now()}`).trim().slice(0, 40);

  const { keyId, keySecret } = getRazorpayCredentials(env);
  if (!razorpayClient && (!keyId || !keySecret)) {
    return {
      statusCode: 401,
      body: {
        ok: false,
        error: 'Razorpay credentials are not configured on the server.',
      },
    };
  }

  try {
    const client = razorpayClient || new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await client.orders.create({
      amount,
      currency,
      receipt,
      notes: body?.notes && typeof body.notes === 'object' ? body.notes : undefined,
    });

    return {
      statusCode: 200,
      body: {
        ok: true,
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
    };
  } catch (error) {
    const status = Number(error?.statusCode);
    if (status === 401) {
      return {
        statusCode: 401,
        body: {
          ok: false,
          error: error?.error?.description || 'Razorpay authentication failed.',
        },
      };
    }

    return {
      statusCode: 500,
      body: {
        ok: false,
        error: error?.error?.description || (error instanceof Error ? error.message : 'Failed to create Razorpay order.'),
      },
    };
  }
}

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
    return {
      valid: false,
      statusCode: 400,
      error: 'Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
    };
  }

  const { keySecret } = getRazorpayCredentials(env);
  if (!keySecret) {
    return {
      valid: false,
      statusCode: 401,
      error: 'Razorpay secret key is not configured on the server.',
    };
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const receivedBuf = Buffer.from(signature, 'utf8');
  const matches = expectedBuf.length === receivedBuf.length && crypto.timingSafeEqual(expectedBuf, receivedBuf);

  if (!matches) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Payment signature verification failed.',
    };
  }

  return {
    valid: true,
    statusCode: 200,
  };
}

export async function handleVerifyRazorpayPayment({ body = {}, env = process.env }) {
  const verification = verifyRazorpaySignature({
    razorpay_order_id: body?.razorpay_order_id,
    razorpay_payment_id: body?.razorpay_payment_id,
    razorpay_signature: body?.razorpay_signature,
    env,
  });

  if (!verification.valid) {
    return {
      statusCode: verification.statusCode,
      body: {
        ok: false,
        verified: false,
        error: verification.error,
      },
    };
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
