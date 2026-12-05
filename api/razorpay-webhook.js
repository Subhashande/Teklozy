import { handleRazorpayWebhook } from '../backend/server/razorpayWebhookHandler.js';

async function readRawBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export async function POST(request) {
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';
  const result = await handleRazorpayWebhook({ rawBody, signature, env: process.env });
  return Response.json(result.body, { status: result.statusCode });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['x-razorpay-signature'] || '';
    const result = await handleRazorpayWebhook({ rawBody, signature, env: process.env });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    console.error('[Razorpay Webhook Error]', error);
    return res.status(500).json({ ok: false, error: 'Webhook processing failed.' });
  }
}
