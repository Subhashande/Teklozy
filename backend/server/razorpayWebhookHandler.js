import crypto from 'node:crypto';
import { getSupabaseConfig, serviceHeaders } from './supabaseAuth.js';

export function verifyRazorpayWebhookSignature({ rawBody, signature, env = process.env }) {
  const secret = (env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const sig = String(signature || '').trim();
  if (!secret || !sig) return false;

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function handleRazorpayWebhook({ rawBody, signature, env = process.env }) {
  if (!(env.RAZORPAY_WEBHOOK_SECRET || '').trim()) {
    return { statusCode: 503, body: { ok: false, error: 'Webhook verification is temporarily unavailable.' } };
  }
  if (!verifyRazorpayWebhookSignature({ rawBody, signature, env })) {
    return { statusCode: 400, body: { ok: false, error: 'Invalid webhook signature.' } };
  }

  let eventPayload;
  try {
    eventPayload = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  } catch {
    return { statusCode: 400, body: { ok: false, error: 'Invalid JSON webhook payload.' } };
  }

  const eventType = String(eventPayload?.event || '');
  const payment = eventPayload?.payload?.payment?.entity;
  const order = eventPayload?.payload?.order?.entity;
  const paymentId = payment?.id || null;
  const orderId = payment?.order_id || order?.id || null;

  if (!paymentId && !orderId) {
    return { statusCode: 200, body: { ok: true, ignored: true } };
  }

  const { supabaseUrl, anonKey, serviceRoleKey } = getSupabaseConfig(env);
  if (!serviceRoleKey) {
    return { statusCode: 500, body: { ok: false, error: 'Service role key not configured.' } };
  }

  const notes = order?.notes || {};
  const eventId = String(notes.event_id || '').trim();
  const userId = String(notes.user_id || '').trim();
  if (eventId !== 'teklozy-hackathon-2026') {
    return { statusCode: 200, body: { ok: true, ignored: true } };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return { statusCode: 200, body: { ok: true, ignored: true } };
  }
  const paymentRecord = {
    payment_id: paymentId,
    order_id: orderId,
    user_id: userId,
    amount: Number(payment?.amount || order?.amount || 0),
    status: String(payment?.status || (eventType.includes('failed') ? 'failed' : 'authorized') || 'unknown'),
    event: eventType,
  };

  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/record_hackathon_payment`, {
    method: 'POST',
    headers: serviceHeaders(env),
    body: JSON.stringify({ p: paymentRecord }),
  });

  if (!res.ok) {
    console.error('[Razorpay Webhook Ledger Error]', res.status);
    return { statusCode: 500, body: { ok: false, error: 'Failed to persist payment ledger event.' } };
  }

  return { statusCode: 200, body: { ok: true } };
}
