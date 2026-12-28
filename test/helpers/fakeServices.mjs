import crypto from 'node:crypto';

/**
 * In-memory Supabase, Google Sheets and Razorpay. They keep real state and enforce the same
 * unique indexes as the database, so tests can check what was saved and not just what was called.
 */
const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

const UNIQUE = {
  hackathon_registrations: [['user_id', 'event_id'], ['payment_reference'], ['razorpay_order_id']],
  club_applications: [['club_id', 'email']],
};

function matcher(expression) {
  const [, operator, raw] = expression.match(/^(eq|in)\.([\s\S]*)$/);
  if (operator === 'eq') return (value) => String(value) === raw.replace(/^"([\s\S]*)"$/, '$1');
  const allowed = new Set([...raw.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]));
  return (value) => allowed.has(String(value));
}

function rowFilter(params) {
  const tests = [];
  for (const [key, value] of params) {
    if (['select', 'order', 'limit'].includes(key)) continue;
    if (key === 'or') {
      const parts = [...value.slice(1, -1).matchAll(/([a-z_]+)\.(eq\."(?:[^"\\]|\\.)*")/g)];
      tests.push((row) => parts.some(([, column, test]) => matcher(test)(row[column])));
    } else {
      const matches = matcher(value);
      tests.push((row) => matches(row[key]));
    }
  }
  return (row) => tests.every((test) => test(row));
}

export function createFakeServices({ users = {}, roles = {} } = {}) {
  const state = {
    tables: { hackathon_registrations: [], club_applications: [] },
    ledger: [],
    sheets: new Map([['Registrations', []]]),
    calls: [],
    /** Set to (url, method) => Response | undefined to break something. */
    intercept: null,
  };

  function supabase(url, method, body) {
    const table = url.pathname.split('/').pop();
    if (url.pathname.includes('/rpc/')) {
      state.ledger.push(body.p);
      return new Response(null, { status: 204 });
    }
    if (table === 'profiles') {
      return json([{ role: roles[url.searchParams.get('id').slice(3)] || 'student' }]);
    }
    const rows = state.tables[table];
    const matches = rowFilter(url.searchParams);
    if (method === 'GET') return json(rows.filter(matches).slice(0, Number(url.searchParams.get('limit') || 1000)));
    if (method === 'PATCH') {
      const changed = rows.filter(matches);
      for (const row of changed) Object.assign(row, body);
      return json(changed);
    }
    const clash = UNIQUE[table].some((columns) =>
      rows.some((row) => columns.every((c) => body[c] != null && row[c] === body[c]))
    );
    if (clash) return json({ code: '23505', message: 'duplicate key value violates unique constraint' }, 409);
    const row = { id: crypto.randomUUID(), ...body };
    rows.push(row);
    return json([row], 201);
  }

  function google(url, method, body) {
    if (url.pathname.endsWith(':batchUpdate')) {
      const title = body.requests[0].addSheet?.properties.title;
      if (title) state.sheets.set(title, []);
      return json({});
    }
    if (url.searchParams.get('fields')) {
      return json({ sheets: [...state.sheets.keys()].map((title) => ({ properties: { title } })) });
    }
    const [tab, range] = decodeURIComponent(url.pathname.split('/values/')[1]).split('!');
    const sheet = state.sheets.get(tab);
    if (!sheet) return json({ error: { message: 'Unable to parse range' } }, 400);
    if (range.endsWith(':append')) {
      sheet.push(...body.values);
      return json({});
    }
    if (method === 'PUT') {
      const [, letter, row] = range.match(/^([A-Z])(\d+)$/);
      sheet[Number(row) - 1][letter.charCodeAt(0) - 65] = body.values[0][0];
      return json({});
    }
    return json({ values: range === 'A1:Z1' ? sheet.slice(0, 1) : sheet.slice(1).map((row) => [row[0]]) });
  }

  async function fakeFetch(input, init = {}) {
    const url = new URL(String(input));
    const method = init.method || 'GET';
    state.calls.push(`${method} ${url.host}${url.pathname}`);
    const broken = await state.intercept?.(url, method);
    if (broken) return broken;
    if (url.host === 'oauth2.googleapis.com') return json({ access_token: 'google-token', expires_in: 3600 });
    const body = init.body ? JSON.parse(init.body) : undefined;
    if (url.host === 'sheets.googleapis.com') return google(url, method, body);
    if (url.pathname === '/auth/v1/user') {
      const user = users[init.headers.Authorization.replace('Bearer ', '')];
      return user ? json(user) : json({ msg: 'invalid token' }, 401);
    }
    return supabase(url, method, body);
  }

  return {
    state,
    env: {
      VITE_SUPABASE_URL: 'https://project.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'anon',
      SUPABASE_SECRET_KEY: 'server-key',
      RAZORPAY_KEY_ID: 'rzp_test_key',
      RAZORPAY_KEY_SECRET: 'razorpay-secret',
      RAZORPAY_WEBHOOK_SECRET: 'webhook-secret',
      GOOGLE_SERVICE_ACCOUNT_EMAIL: `${crypto.randomUUID()}@test`, // A fresh token cache per test.
      GOOGLE_PRIVATE_KEY: privateKey,
      GOOGLE_HACKATHON_SHEET_ID: 'hackathon-sheet',
      GOOGLE_CLUBS_SHEET_ID: 'clubs-sheet',
      HACKATHON_REGISTRATION_CLOSES_AT: '2099-01-01T00:00:00+05:30',
    },
    /** Replaces fetch and silences expected error logs until the test ends. */
    install(t) {
      const { fetch: realFetch } = globalThis;
      const { error: realError } = console;
      globalThis.fetch = fakeFetch;
      console.error = () => {};
      t.after(() => {
        globalThis.fetch = realFetch;
        console.error = realError;
      });
    },
  };
}

export function createFakeRazorpay() {
  const orders = new Map();
  const payments = new Map();
  const get = (map) => async (id) => {
    if (!map.has(id)) throw Object.assign(new Error('not found'), { statusCode: 400 });
    return { ...map.get(id) };
  };
  const client = {
    orders: {
      create: async (input) => {
        const order = { ...input, id: `order_${orders.size + 1}` };
        orders.set(order.id, order);
        return order;
      },
      fetch: get(orders),
    },
    payments: {
      fetch: get(payments),
      capture: async (id) => Object.assign(payments.get(id), { status: 'captured' }),
    },
  };
  return {
    client,
    orders,
    payments,
    /** What Razorpay Checkout hands back to the browser after a payment. */
    pay(orderId, status = 'captured') {
      const id = `pay_${payments.size + 1}`;
      payments.set(id, { id, order_id: orderId, status, amount: orders.get(orderId)?.amount });
      return {
        razorpay_order_id: orderId,
        razorpay_payment_id: id,
        razorpay_signature: crypto.createHmac('sha256', 'razorpay-secret').update(`${orderId}|${id}`).digest('hex'),
      };
    },
  };
}

export const json503 = () => json({ message: 'down' }, 503);
