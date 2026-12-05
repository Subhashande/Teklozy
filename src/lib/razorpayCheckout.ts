export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutParams {
  teamSize: number;
  accessToken: string;
  receipt?: string;
  name?: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: { error?: { description?: string; reason?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

async function ensureRazorpayScriptLoaded(): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('Razorpay Checkout is only available in the browser.');
  }
  if (window.Razorpay) {
    return;
  }

  const existing = document.querySelector<HTMLScriptElement>('script[src*="checkout.razorpay.com/v1/checkout.js"]');
  if (existing) {
    await new Promise<void>((resolve, reject) => {
      if (window.Razorpay) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay Checkout SDK.')), { once: true });
    });
    if (window.Razorpay) return;
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to load Razorpay Checkout. Please check your internet connection.'));
    document.head.appendChild(script);
  });
}

export async function openRazorpayCheckout(params: RazorpayCheckoutParams): Promise<RazorpaySuccessResponse> {
  const keyId = (import.meta.env.VITE_RAZORPAY_KEY_ID || '').trim();
  if (!keyId) {
    throw new Error('Razorpay Key ID (VITE_RAZORPAY_KEY_ID) is not configured.');
  }
  if (!params.accessToken) {
    throw new Error('Authentication required before starting payment.');
  }

  await ensureRazorpayScriptLoaded();
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK failed to initialize.');
  }

  const createRes = await fetch('/api/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: JSON.stringify({
      teamSize: params.teamSize,
      receipt: params.receipt,
    }),
  });

  const orderData = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !orderData.order_id) {
    throw new Error(orderData.error || 'Could not initialize Razorpay payment order.');
  }

  return new Promise<RazorpaySuccessResponse>((resolve, reject) => {
    let settled = false;
    let lastFailureMessage = '';

    const finishError = (message: string) => {
      if (settled) return;
      settled = true;
      reject(new Error(message));
    };

    const rzp = new window.Razorpay!({
      key: keyId,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      order_id: orderData.order_id,
      name: params.name || 'Teklozy Hackathon 2026',
      description: params.description || 'Squad Registration Fee',
      prefill: params.prefill,
      theme: { color: '#071A30' },
      modal: {
        ondismiss: () => {
          finishError(
            lastFailureMessage ||
              'Payment cancelled. Complete the Razorpay checkout to confirm your registration.'
          );
        },
      },
      handler: async (response: RazorpaySuccessResponse) => {
        try {
          const verifyRes = await fetch('/api/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });

          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok || !verifyData.verified) {
            finishError(verifyData.error || 'Payment signature verification failed. Please contact support.');
            return;
          }

          if (!settled) {
            settled = true;
            resolve({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
          }
        } catch (err) {
          finishError(err instanceof Error ? err.message : 'Unable to verify payment signature.');
        }
      },
    });

    // Remember payment.failed without closing/rejecting early so the user can retry inside Checkout (e.g. card declined -> UPI)
    rzp.on('payment.failed', (failure) => {
      lastFailureMessage =
        failure?.error?.description || failure?.error?.reason || 'Payment failed. Please try again.';
    });

    rzp.open();
  });
}
