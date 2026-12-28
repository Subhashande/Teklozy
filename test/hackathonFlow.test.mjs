import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleHackathonRegistration, handleRetryHackathonSheetsSync } from '../backend/server/hackathonRegisterHandler.js';
import { createRazorpayOrder } from '../backend/server/razorpayHandler.js';
import { createFakeRazorpay, createFakeServices, json503 } from './helpers/fakeServices.mjs';

const ASHA = '11111111-1111-4111-8111-111111111111';
const RAVI = '22222222-2222-4222-8222-222222222222';

const form = (overrides = {}) => ({
  fullName: 'Asha Rao',
  email: 'asha@example.com',
  phone: '+91 98765 43210',
  college: 'St. Joseph’s College',
  branch: 'CSE',
  teamName: 'Builders',
  teamSize: 2,
  preferredDomain: 'Medical',
  challengeTitle: 'ClaimCare AI',
  termsAccepted: true,
  teamMembers: [{ name: 'Kiran', email: 'kiran@example.com', phone: '9876543211', college: 'CIET' }],
  ...overrides,
});

function setup(t) {
  const services = createFakeServices({
    users: { asha: { id: ASHA, email: 'asha@example.com' }, ravi: { id: RAVI, email: 'ravi@example.com' } },
    roles: { [RAVI]: 'management' },
  });
  services.install(t);
  const razorpay = createFakeRazorpay();
  const as = (who) => ({ authHeader: `Bearer ${who}`, env: services.env, razorpayClient: razorpay.client });
  return {
    ...services,
    razorpay,
    rows: services.state.tables.hackathon_registrations,
    order: (who = 'asha', teamSize = 2) => createRazorpayOrder({ body: { teamSize }, ...as(who) }),
    register: (body, who = 'asha') => handleHackathonRegistration({ body, ...as(who) }),
    backfill: () => handleRetryHackathonSheetsSync({ authHeader: 'Bearer ravi', env: services.env }),
  };
}

async function paidForm(app, overrides) {
  const { body } = await app.order();
  return form({ ...app.razorpay.pay(body.order_id), ...overrides });
}

describe('Hackathon registration, from payment to sheet', () => {
  it('saves a paid registration, its order ID, and a row in the sheet', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    const res = await app.register(body);

    assert.equal(res.statusCode, 201);
    assert.equal(app.rows.length, 1);
    const [row] = app.rows;
    assert.equal(row.user_id, ASHA);
    assert.equal(row.payment_status, 'Paid');
    assert.equal(row.total_fee, 298);
    assert.equal(row.razorpay_order_id, body.razorpay_order_id);
    assert.equal(row.phone, '9876543210');
    assert.equal(row.sheets_synced, true);
    const sheet = app.state.sheets.get('Registrations');
    assert.equal(sheet.length, 2, 'header and one registration');
    assert.equal(sheet[1][0], row.registration_id);
  });

  it('returns the same registration when the same payment is sent again', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    const first = await app.register(body);
    const again = await app.register(body);
    assert.equal(again.statusCode, 200);
    assert.equal(again.body.registration.id, first.body.registration.id);
    assert.equal(app.rows.length, 1);
  });

  it('gives five simultaneous submits of one payment one registration, and no errors', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    const all = await Promise.all(Array.from({ length: 5 }, () => app.register(body)));
    assert.equal(app.rows.length, 1);
    assert.ok(all.every((res) => res.body.ok));
    assert.equal(new Set(all.map((res) => res.body.registration.id)).size, 1);
  });

  it('refuses a payment that belongs to another account', async (t) => {
    const app = setup(t);
    const res = await app.register(await paidForm(app), 'ravi');
    assert.equal(res.statusCode, 403);
    assert.equal(app.rows.length, 0);
  });

  it('refuses an order that carries no owner', async (t) => {
    const app = setup(t);
    app.razorpay.orders.set('order_x', { id: 'order_x', amount: 29800, currency: 'INR' });
    const res = await app.register(form(app.razorpay.pay('order_x')));
    assert.equal(res.statusCode, 403);
  });

  it('refuses a bigger team than was paid for', async (t) => {
    const app = setup(t);
    const third = { name: 'Meena', email: 'meena@example.com', phone: '9876543212', college: 'CIET' };
    const res = await app.register(await paidForm(app, { teamSize: 3, teamMembers: [...form().teamMembers, third] }));
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /amount/);
  });

  it('refuses a forged signature and a failed payment', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    assert.equal((await app.register({ ...body, razorpay_signature: 'f'.repeat(64) })).statusCode, 400);
    app.razorpay.payments.get(body.razorpay_payment_id).status = 'failed';
    assert.equal((await app.register(body)).statusCode, 400);
    assert.equal(app.rows.length, 0);
  });

  it('accepts a payment that Razorpay captured while we were trying to', async (t) => {
    const app = setup(t);
    const { body } = await app.order();
    const proof = app.razorpay.pay(body.order_id, 'authorized');
    app.razorpay.client.payments.capture = async (id) => {
      app.razorpay.payments.get(id).status = 'captured';
      throw new Error('This payment has already been captured');
    };
    assert.equal((await app.register(form(proof))).statusCode, 201);
  });

  it('still saves a paid registration when the order ID column has not been migrated', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    let refused = 0;
    app.state.intercept = (url, method) => {
      if (method === 'POST' && url.pathname.endsWith('hackathon_registrations') && refused++ === 0) {
        return new Response(JSON.stringify({ code: 'PGRST204' }), { status: 400 });
      }
    };
    assert.equal((await app.register(body)).statusCode, 201);
    assert.equal(app.rows.length, 1);
  });

  it('keeps the registration when Google is down, and the backfill adds it later', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    app.state.intercept = (url) => (url.host === 'sheets.googleapis.com' ? json503() : undefined);
    const res = await app.register(body);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.sheetsSync.synced, false);
    assert.doesNotMatch(JSON.stringify(res.body), /down/, 'the internal reason stays on the server');
    assert.match(app.rows[0].sheets_sync_error, /503/, 'but it is stored for the team');

    app.state.intercept = null;
    assert.equal((await app.backfill()).body.results[0].synced, true);
    assert.equal(app.rows[0].sheets_synced, true);
    assert.equal(app.state.sheets.get('Registrations').length, 2);
  });
});

describe('Nobody is charged for a registration that cannot be saved', () => {
  it('creates no order for someone who is already registered', async (t) => {
    const app = setup(t);
    await app.register(await paidForm(app));
    const res = await app.order();
    assert.equal(res.statusCode, 409);
    assert.equal(app.razorpay.orders.size, 1);
  });

  it('creates no order while the database cannot be checked', async (t) => {
    const app = setup(t);
    app.state.intercept = (url) => (url.pathname.includes('/rest/') ? json503() : undefined);
    assert.equal((await app.order()).statusCode, 503);
    assert.equal(app.razorpay.orders.size, 0);
  });

  it('creates no order once registration has closed, and says when that was', async (t) => {
    const app = setup(t);
    app.env.HACKATHON_REGISTRATION_CLOSES_AT = '2026-12-20T23:59:59+05:30';
    const res = await createRazorpayOrder({
      body: { teamSize: 2 }, authHeader: 'Bearer asha', env: app.env,
      razorpayClient: app.razorpay.client, now: new Date('2026-12-21T00:00:00+05:30'),
    });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /20 December 2026/);
  });

  it('treats an unreadable closing date as closed', async (t) => {
    const app = setup(t);
    app.env.HACKATHON_REGISTRATION_CLOSES_AT = 'next friday';
    assert.equal((await app.order()).statusCode, 400);
  });

  it('finds mistakes in the whole form before payment', async (t) => {
    const app = setup(t);
    const check = (overrides) => app.register({ ...form(overrides), checkDuplicateOnly: true });
    assert.equal((await check({})).statusCode, 200);
    const sameEmail = [{ ...form().teamMembers[0], email: 'ASHA@example.com' }];
    const res = await check({ teamMembers: sameEmail });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /unique/);
  });

  it('asks for a retry, not a new login, when the login service is down', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    app.state.intercept = (url) => (url.pathname.includes('/auth/') ? json503() : undefined);
    assert.equal((await app.register(body)).statusCode, 503);
  });
});

describe('Privacy', () => {
  it('does not reveal whether another person has registered', async (t) => {
    const app = setup(t);
    await app.register(await paidForm(app));
    for (const email of ['asha@example.com', `x,user_id.eq.${ASHA}`, 'x)', '*']) {
      const res = await app.register({ checkDuplicateOnly: true, email }, 'ravi');
      assert.deepEqual(res.body, { ok: true, eligible: true });
    }
  });

  it('does not show database errors to the browser', async (t) => {
    const app = setup(t);
    const body = await paidForm(app);
    app.state.intercept = (_url, method) =>
      method === 'POST' && _url.pathname.endsWith('hackathon_registrations')
        ? new Response(JSON.stringify({ code: '42501', message: 'permission denied for table secret' }), { status: 403 })
        : undefined;
    const res = await app.register(body);
    assert.equal(res.statusCode, 503);
    assert.doesNotMatch(JSON.stringify(res.body), /permission|secret|42501/);
  });
});
