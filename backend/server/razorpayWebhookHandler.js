import crypto from 'node:crypto';
import { getSupabaseConfig } from './supabaseAuth.js';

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

  const notes = payment?.notes || order?.notes || {};
  const ledgerRow = {
    razorpay_payment_id: paymentId,
    razorpay_order_id: orderId,
    user_id: notes.user_id || null,
    event_id: notes.event_id || 'teklozy-hackathon-2026',
    amount_paise: Number(payment?.amount || order?.amount || 0),
    currency: String(payment?.currency || order?.currency || 'INR'),
    status: String(payment?.status || eventType || 'unknown'),
    webhook_event: eventType,
    raw_payload: eventPayload,
  };

  const res = await fetch(`${supabaseUrl}/rest/v1/hackathon_payment_ledger`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(ledgerRow),
  });

  if (!res.ok) {
    console.error('[Razorpay Webhook Ledger Error]', res.status);
    return { statusCode: 500, body: { ok: false, error: 'Failed to persist payment ledger event.' } };
  }

  return { statusCode: 200, body: { ok: true } };
}
