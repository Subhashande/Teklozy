import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { describe, it } from 'node:test';
import { parseRegistration } from '../backend/server/domain/hackathon.js';
import { getGoogleAccessToken } from '../backend/server/google/sheetsClient.js';
import { createApiHandler, MAX_BODY_BYTES } from '../backend/server/lib/apiHandler.js';
import { request, withDeadline } from '../backend/server/lib/httpClient.js';
import { hasUnsupportedCharacters, isEmail, normalizePhone, webUrl } from '../backend/server/lib/text.js';
import { appendHackathonRegistrations } from '../backend/server/sheetsHandler.js';
import { createFakeServices, json503 } from './helpers/fakeServices.mjs';

function useFetch(t, fake) {
  const real = globalThis.fetch;
  globalThis.fetch = fake;
  t.after(() => { globalThis.fetch = real; });
}

describe('Outgoing requests', () => {
  const fast = { baseDelayMs: 1 };

  it('repeats a read that failed for a moment', async (t) => {
    let calls = 0;
    useFetch(t, async () => new Response('', { status: ++calls < 3 ? 503 : 200 }));
    assert.equal((await request('https://x', fast)).status, 200);
    assert.equal(calls, 3);
  });

  it('never repeats a write that may have worked', async (t) => {
    let calls = 0;
    useFetch(t, async () => { calls += 1; return json503(); });
    await request('https://x', { ...fast, method: 'POST' });
    assert.equal(calls, 1);
    useFetch(t, async () => { calls += 1; throw new Error('socket closed'); });
    await assert.rejects(request('https://x', { ...fast, method: 'POST' }));
    assert.equal(calls, 2);
  });

  it('gives up on a server that never answers', async (t) => {
    useFetch(t, (_url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    }));
    // Node does not stay alive for AbortSignal timers alone.
    const alive = setInterval(() => {}, 10);
    t.after(() => clearInterval(alive));
    await assert.rejects(request('https://x', { ...fast, timeoutMs: 30, retries: 1 }), { name: 'TimeoutError' });
  });

  it('stops waiting at a deadline', async () => {
    await assert.rejects(withDeadline(new Promise(() => {}), 5, 'too slow'), /too slow/);
    assert.equal(await withDeadline(Promise.resolve(1), 50, 'too slow'), 1);
  });
});

describe('API handler, over real HTTP', () => {
  async function serve(t, run) {
    const handler = createApiHandler({ name: 'test', run });
    const server = http.createServer((req, res) => handler(req, res, { SECRET: 's' })).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => { server.closeAllConnections(); server.close(); });
    // A plain agent, so that a proxy configured on the machine is not used for localhost.
    return ({ method = 'POST', headers, body } = {}) =>
      new Promise((resolve, reject) => {
        const { port } = server.address();
        const req = http.request({ host: '127.0.0.1', port, method, headers, agent: new http.Agent() }, async (res) => {
          const chunks = [];
          for await (const chunk of res) chunks.push(chunk);
          resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString() });
        });
        req.on('error', reject);
        req.end(body);
      });
  }
  const echo = async ({ body, authHeader }) => ({ statusCode: 200, body: { body, authHeader } });

  it('passes on the body and login, and forbids caching', async (t) => {
    const call = await serve(t, echo);
    const res = await call({ body: '{"a":1}', headers: { Authorization: 'Bearer t' } });
    assert.deepEqual(JSON.parse(res.text), { body: { a: 1 }, authHeader: 'Bearer t' });
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.equal((await call({})).status, 200, 'an empty body is fine');
  });

  it('answers bad input with a 4xx', async (t) => {
    const call = await serve(t, echo);
    assert.equal((await call({ body: '{oops' })).status, 400);
    assert.equal((await call({ body: '[1]' })).status, 400);
    assert.equal((await call({ body: 'x'.repeat(MAX_BODY_BYTES + 1) })).status, 413);
    const wrongMethod = await call({ method: 'DELETE' });
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.headers.allow, 'POST');
  });

  it('hides unexpected errors behind an ID that support can look up', async (t) => {
    const logged = t.mock.method(console, 'error', () => {});
    const call = await serve(t, async () => { throw new Error('password=hunter2'); });
    const res = await call({ body: '{}' });
    const body = JSON.parse(res.text);
    assert.equal(res.status, 500);
    assert.doesNotMatch(JSON.stringify(body), /hunter2/);
    assert.ok(logged.mock.calls[0].arguments[0].includes(body.requestId));
  });

  it('works with a body that Vercel has already parsed, or failed to parse', async () => {
    const run = async (req) => {
      const res = { headers: {}, setHeader() {}, end(text) { this.text = text; } };
      await createApiHandler({ name: 'test', run: echo })({ method: 'POST', headers: {}, ...req }, res);
      return { status: res.statusCode, body: JSON.parse(res.text) };
    };
    assert.deepEqual((await run({ body: { a: 1 } })).body.body, { a: 1 });
    const broken = Object.defineProperty({ method: 'POST', headers: {} }, 'body', {
      enumerable: true, get() { throw new Error('Invalid JSON'); },
    });
    const res = { setHeader() {}, end() {} };
    await createApiHandler({ name: 'test', run: echo })(broken, res);
    assert.equal(res.statusCode, 400);
  });
});

describe('Text rules', () => {
  it('accepts names in any language and phone-keyboard punctuation, but not emoji', () => {
    for (const ok of ['José', 'రంజిత్', 'St. Joseph’s – Guntur', 'Team #1 (A*)']) {
      assert.equal(hasUnsupportedCharacters(ok), false, ok);
    }
    for (const bad of ['Rockets 🚀', '🇮🇳', '1️⃣', 'line\nbreak']) assert.equal(hasUnsupportedCharacters(bad), true, bad);
  });

  it('reads Indian phone numbers however they are typed', () => {
    for (const phone of ['9876543210', '+91 98765 43210', '09876543210', '98765-43210']) {
      assert.equal(normalizePhone(phone), '9876543210');
    }
    assert.equal(normalizePhone('9198765432'), '9198765432', 'a number may itself start with 91');
  });

  it('checks emails and links', () => {
    assert.ok(isEmail('a.b+c@mail.co.in'));
    for (const bad of ['a@b', 'a b@c.in', 'a,b@c.in', 'a)@c.in']) assert.equal(isEmail(bad), false, bad);
    assert.equal(webUrl('https://github.com/a'), 'https://github.com/a');
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'github']) assert.equal(webUrl(bad), null, bad);
  });

  it('survives any junk in a registration form', () => {
    for (const junk of [null, 'x', 7, {}, { teamMembers: 'x' }, { teamSize: 4, teamMembers: [null, 1, 'x'] }, { teamSize: 1e9 }]) {
      assert.ok(parseRegistration(junk).errors.length > 0);
    }
  });
});

describe('Google Sheets at scale', () => {
  const registration = (i) => ({ id: `TK-${i}`, teamName: '=HYPERLINK("x")', teamSize: 2 });

  it('writes 200 registrations with four calls to the Sheets API', async (t) => {
    const { env, state, install } = createFakeServices();
    install(t);
    const { appended } = await appendHackathonRegistrations(Array.from({ length: 200 }, (_, i) => registration(i)), env);
    assert.equal(appended, 200);
    assert.ok(state.calls.filter((call) => call.includes('sheets.googleapis.com')).length <= 4);
    assert.equal(state.sheets.get('Registrations')[1][2], `'=HYPERLINK("x")`);
  });

  it('writes nothing when it cannot see what is already there', async (t) => {
    const { env, state, install } = createFakeServices();
    install(t);
    state.sheets.set('Registrations', [['Registration ID'], ['TK-1']]);
    state.intercept = (url) => (decodeURIComponent(url.pathname).endsWith('A2:A') ? json503() : undefined);
    await assert.rejects(appendHackathonRegistrations([registration(1)], env));
    assert.equal(state.sheets.get('Registrations').length, 2);
  });

  it('shares one Google login between simultaneous requests', async (t) => {
    const { env, state, install } = createFakeServices();
    install(t);
    await Promise.all(Array.from({ length: 20 }, () => getGoogleAccessToken(env)));
    assert.equal(state.calls.length, 1);
  });
});

describe('Browser tab', () => {
  it('uses the Teklozy logo, and every icon file exists', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    const icons = [...html.matchAll(/rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(icons, ['/favicon.ico', '/icon-192.png', '/apple-touch-icon.png']);
    for (const icon of icons) assert.ok(fs.statSync(`public${icon}`).size > 500, icon);
  });
});
