/* global window */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createServer } from 'vite';

/** Runs the website's own service files, with a fake browser and a fake network. */
const real = { fetch: globalThis.fetch, window: globalThis.window, document: globalThis.document };
let vite;
let lib;
let respond;
let calls;

const storage = () => {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const SESSION = 'teklozy_supabase_session';
const login = (expiresIn) =>
  window.localStorage.setItem(SESSION, JSON.stringify({
    access_token: 'old', refresh_token: 'r1', expires_at: Date.now() / 1000 + expiresIn, user: { id: 'u1', email: 'a@b.in' },
  }));

before(async () => {
  vite = await createServer({
    configFile: false,
    logLevel: 'silent',
    appType: 'custom',
    server: { middlewareMode: true, ws: false },
    optimizeDeps: { noDiscovery: true },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': '"https://project.supabase.co"',
      'import.meta.env.VITE_SUPABASE_ANON_KEY': '"anon"',
    },
  });
  const load = (name) => vite.ssrLoadModule(`/src/lib/${name}.ts`);
  lib = {
    ...(await load('supabase')), ...(await load('eventsService')),
    ...(await load('clubsService')), ...(await load('razorpayCheckout')),
  };
});
after(async () => {
  Object.assign(globalThis, real);
  await vite.close();
});
beforeEach(() => {
  calls = [];
  globalThis.window = { localStorage: storage(), sessionStorage: storage(), dispatchEvent() {} };
  globalThis.fetch = async (url, init) => {
    calls.push(String(url));
    return respond(String(url), init);
  };
});

describe('Staying logged in', () => {
  it('refreshes once when several parts of the page ask together', async () => {
    login(-10);
    respond = () => json({ access_token: 'new', refresh_token: 'r2', expires_in: 3600, user: { id: 'u1' } });
    const sessions = await Promise.all([1, 2, 3].map(() => lib.getValidSession()));
    assert.equal(calls.length, 1);
    assert.ok(sessions.every((session) => session.access_token === 'new'));
  });

  it('does not log out because of a bad connection', async () => {
    login(-10);
    respond = () => { throw new TypeError('offline'); };
    await assert.rejects(lib.getValidSession(), /connection/);
    respond = () => json({}, 503);
    await assert.rejects(lib.getValidSession());
    assert.ok(window.localStorage.getItem(SESSION));
  });

  it('logs out when the server refuses the token', async () => {
    login(-10);
    respond = () => json({ error: 'invalid_grant' }, 400);
    assert.equal(await lib.getValidSession(), null);
    assert.equal(window.localStorage.getItem(SESSION), null);
  });
});

describe('Never showing success that did not happen', () => {
  const workshop = { eventId: 'workshop-1', eventTitle: 'W', email: 'a@b.in', fullName: 'A' };
  const local = (key) => JSON.parse(window.localStorage.getItem(key) || '[]');

  it('reports an event registration that the server refused', async () => {
    login(3600);
    respond = () => json({ code: '42501' }, 403);
    await assert.rejects(lib.registerForEvent(workshop), /Could not save/);
    respond = () => json({ code: '23505' }, 409);
    await assert.rejects(lib.registerForEvent(workshop), /already exists/);
    respond = () => new Response(null, { status: 201 });
    assert.equal((await lib.registerForEvent(workshop)).status, 'Submitted');
  });

  it('does not show an application as accepted when the server said no', async () => {
    login(3600);
    const row = { id: 'app-1', club_id: 'dev-club', status: 'Submitted', email: 'a@b.in' };
    respond = () => json([row]);
    await lib.getAllClubApplications();
    respond = () => json({ ok: false, error: 'You can hold at most two club places at a time.' }, 409);
    await assert.rejects(lib.updateClubApplicationStatus('app-1', 'Accepted'), /two club/);
    respond = () => json([row]);
    const [application] = await lib.getStudentClubApplications('a@b.in');
    assert.equal(application.status, 'Submitted');
    assert.equal(local('teklozy_club_memberships_v1').length, 0);
  });

  it('shows a student the status from the server', async () => {
    login(3600);
    respond = () => json([{ id: 'app-1', club_id: 'dev-club', status: 'Shortlisted', email: 'a@b.in', created_at: '2026-12-01' }]);
    const [application] = await lib.getStudentClubApplications('a@b.in');
    assert.equal(application.status, 'Shortlisted');
  });
});

describe('Razorpay Checkout', () => {
  it('can be tried again after its script failed to load', async () => {
    const scripts = [];
    globalThis.document = {
      createElement: () => ({ remove() {} }),
      head: { appendChild: (script) => { scripts.push(script); queueMicrotask(() => script.onerror()); } },
    };
    const open = () => lib.openRazorpayCheckout({ teamSize: 2, accessToken: 't' });
    await assert.rejects(open(), /Unable to load/);
    await assert.rejects(open(), /Unable to load/);
    assert.equal(scripts.length, 2);
  });
});
