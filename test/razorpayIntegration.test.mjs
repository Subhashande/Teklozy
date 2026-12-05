import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  createRazorpayOrder,
  handleVerifyRazorpayPayment,
} from '../backend/server/razorpayHandler.js';

describe('Razorpay Standard Checkout Backend Integration', () => {
  const testEnv = {
    RAZORPAY_KEY_ID: 'rzp_test_dummyKey123',
    RAZORPAY_KEY_SECRET: 'dummy_secret_key_for_hmac_tests',
  };

  it('1. Rejects order creation below minimum 100 paise with 400', async () => {
    const res = await createRazorpayOrder({
      body: { amount: 99, currency: 'INR', receipt: 'rcpt_1' },
      env: testEnv,
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.ok, false);
  });

  it('2. Returns 401 when Razorpay credentials are missing', async () => {
    const res = await createRazorpayOrder({
      body: { amount: 30000, currency: 'INR', receipt: 'rcpt_2' },
      env: {},
    });
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.ok, false);
  });

  it('3. Creates order and returns { order_id, amount, currency }', async () => {
    const mockClient = {
      orders: {
        create: async (payload) => ({
          id: 'order_Test123456',
          amount: payload.amount,
          currency: payload.currency,
        }),
      },
    };
    const res = await createRazorpayOrder({
      body: { amount: 30000, currency: 'INR', receipt: 'rcpt_3' },
      env: testEnv,
      razorpayClient: mockClient,
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.order_id, 'order_Test123456');
    assert.equal(res.body.amount, 30000);
    assert.equal(res.body.currency, 'INR');
  });

  it('4. Handles Razorpay API errors with 500', async () => {
    const failingClient = {
      orders: {
        create: async () => {
          throw new Error('Razorpay gateway timeout');
        },
      },
    };
    const res = await createRazorpayOrder({
      body: { amount: 30000, currency: 'INR' },
      env: testEnv,
      razorpayClient: failingClient,
    });
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.ok, false);
  });

  it('5. Rejects verify-payment when required fields are missing (400)', async () => {
    const res = await handleVerifyRazorpayPayment({
      body: { razorpay_order_id: 'order_1' },
      env: testEnv,
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.verified, false);
  });

  it('6. Rejects verify-payment on HMAC-SHA256 signature mismatch (400)', async () => {
    const res = await handleVerifyRazorpayPayment({
      body: {
        razorpay_order_id: 'order_Test123',
        razorpay_payment_id: 'pay_Test456',
        razorpay_signature: 'invalid_signature_hex',
      },
      env: testEnv,
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.verified, false);
  });

  it('7. Verifies valid HMAC-SHA256(order_id|payment_id, KEY_SECRET) signature (200)', async () => {
    const orderId = 'order_Test123';
    const paymentId = 'pay_Test456';
    const validSig = crypto
      .createHmac('sha256', testEnv.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const res = await handleVerifyRazorpayPayment({
      body: {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSig,
      },
      env: testEnv,
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.verified, true);
    assert.equal(res.body.order_id, orderId);
    assert.equal(res.body.payment_id, paymentId);
  });
});
