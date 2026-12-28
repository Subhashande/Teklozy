import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { POST } from '../api/razorpay-webhook.js';
import { handleRazorpayWebhook } from '../backend/server/razorpayWebhookHandler.js';
import { createFakeRazorpay, createFakeServices, json503 } from './helpers/fakeServices.mjs';

const USER = '11111111-1111-4111-8111-111111111111';
const EVENT = 'teklozy-hackathon-2026';
const sign = (rawBody) => crypto.createHmac('sha256', 'webhook-secret').update(rawBody).digest('hex');

function setup(t) {
  const services = createFakeServices();
  services.install(t);
  const razorpay = createFakeRazorpay();
  razorpay.orders.set('order_1', { id: 'order_1', notes: { user_id: USER, event_id: EVENT } });
  razorpay.orders.set('order_2', { id: 'order_2', notes: { user_id: USER, event_id: 'another-event' } });
  const send = (event, payload, signature) => {
    const rawBody = JSON.stringify({ event, payload });
    return handleRazorpayWebhook({
      rawBody, signature: signature ?? sign(rawBody), env: services.env, razorpayClient: razorpay.client,
    });
  };
  return { ...services, razorpay, send };
}
const payment = (fields = {}) => ({
  payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 29800, status: 'captured', ...fields } },
});

describe('Razorpay webhook', () => {
  it('records payment.captured, which arrives without the order', async (t) => {
    const app = setup(t);
    assert.equal((await app.send('payment.captured', payment())).statusCode, 200);
    assert.deepEqual(app.state.ledger, [
      { payment_id: 'pay_1', order_id: 'order_1', user_id: USER, amount: 29800, status: 'captured', event: 'payment.captured' },
    ]);
  });

  it('records order.paid without another call to Razorpay', async (t) => {
    const app = setup(t);
    app.razorpay.client.orders.fetch = () => assert.fail('the order was in the event');
    await app.send('order.paid', { ...payment(), order: { entity: app.razorpay.orders.get('order_1') } });
    assert.equal(app.state.ledger.length, 1);
  });

  it('takes the owner from the order, not from notes that the browser can set', async (t) => {
    const app = setup(t);
    const notes = { user_id: '99999999-9999-4999-8999-999999999999', event_id: EVENT };
    await app.send('payment.captured', payment({ notes }));
    assert.equal(app.state.ledger[0].user_id, USER);
  });

  it('ignores other events and unknown orders', async (t) => {
    const app = setup(t);
    for (const order_id of ['order_2', 'order_unknown']) {
      assert.deepEqual((await app.send('payment.captured', payment({ order_id }))).body, { ok: true, ignored: true });
    }
    assert.equal(app.state.ledger.length, 0);
  });

  it('asks Razorpay to send the event again when something is down', async (t) => {
    const app = setup(t);
    app.state.intercept = (url) => (url.pathname.includes('/rpc/') ? json503() : undefined);
    assert.equal((await app.send('payment.captured', payment())).statusCode, 503);
    app.state.intercept = null;
    app.razorpay.client.orders.fetch = async () => { throw new Error('timeout'); };
    assert.equal((await app.send('payment.captured', payment())).statusCode, 503);
  });

  it('refuses a wrong or missing signature', async (t) => {
    const app = setup(t);
    for (const signature of ['', 'nope', 'a'.repeat(64)]) {
      assert.equal((await app.send('payment.captured', payment(), signature)).statusCode, 400);
    }
  });

  it('checks the signature over the exact bytes received', async (t) => {
    const { env } = setup(t);
    const saved = { ...process.env };
    Object.assign(process.env, env);
    t.after(() => { process.env = saved; });
    const rawBody = '{ "event":"x",  "payload":{}, "url":"https:\\/\\/a.b" }'; // Would change if re-serialised.
    const res = await POST(new Request('https://t/api', {
      method: 'POST', body: rawBody, headers: { 'x-razorpay-signature': sign(rawBody) },
    }));
    assert.equal(res.status, 200);
  });
});
