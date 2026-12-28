import { handleRazorpayWebhook } from '../backend/server/razorpayWebhookHandler.js';

/**
 * Uses the web-standard signature because Razorpay signs the exact bytes it sends. The other
 * handler style receives a parsed body, and turning that back into text can break the signature.
 */
export async function POST(request) {
  try {
    const result = await handleRazorpayWebhook({
      rawBody: await request.text(),
      signature: request.headers.get('x-razorpay-signature') || '',
      env: process.env,
    });
    return Response.json(result.body, { status: result.statusCode });
  } catch (error) {
    console.error('[Razorpay Webhook Error]', error);
    return Response.json({ ok: false, error: 'Webhook processing failed.' }, { status: 500 });
  }
}
