import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  handleHackathonRegistration,
  handleRetryHackathonSheetsSync,
} from '../backend/server/hackathonRegisterHandler.js';

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

function createBaseEnv() {
  return {
    VITE_SUPABASE_URL: 'https://mock-project.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'mock-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'mock-service-role-key',
    GOOGLE_SERVICE_ACCOUNT_EMAIL: 'test@keen-client-407816.iam.gserviceaccount.com',
    GOOGLE_PRIVATE_KEY: privateKey,
    GOOGLE_HACKATHON_SHEET_ID: 'sheet-hackathon-123',
  };
}

function createValidPayload() {
  return {
    fullName: 'Pranay Kumar',
    email: 'pranay@example.com',
    phone: '9876543210',
    college: 'Chalapathi Institute of Engineering',
    branch: 'CSE',
    currentYear: '3rd Year',
    teamName: 'Quantum Builders',
    teamSize: 2,
    preferredDomain: 'Medical',
    challengeTitle: 'Blood Transfusion Safety and Traceability',
    githubUrl: 'https://github.com/pranay',
    linkedinUrl: 'https://linkedin.com/in/pranay',
    termsAccepted: true,
    termsVersion: 'hackathon-2026-v2',
    paymentStatus: 'paid', // Should be ignored by backend!
    studentId: 'spoofed-user-id', // Should be ignored by backend!
    teamMembers: [
      {
        name: 'Harsha Vardhan',
        email: 'harsha@example.com',
        phone: '9876543211',
        college: 'Chalapathi Institute of Engineering',
      },
    ],
  };
}

describe('Teklozy Hackathon Backend Registration & Google Sheets Pipeline', () => {
  it('1. Rejects unauthenticated API requests with 401', async () => {
    const res = await handleHackathonRegistration({
      body: createValidPayload(),
      authHeader: '',
      env: createBaseEnv(),
    });
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.ok, false);
  });

  it('2. Rejects missing required fields or unaccepted terms with 400', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (String(url).includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: 'auth-user-1', email: 'pranay@example.com' }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };
    try {
      const badPayload = createValidPayload();
      badPayload.termsAccepted = false;
      const res = await handleHackathonRegistration({
        body: badPayload,
        authHeader: 'Bearer valid-jwt',
        env: createBaseEnv(),
      });
      assert.equal(res.statusCode, 400);
      assert.match(res.body.error, /Terms/i);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('3. Saves registration with verified user_id, rejects spoofed paid status, and syncs to Google Sheets', async () => {
    const origFetch = globalThis.fetch;
    const insertedRows = [];
    const appendedSheetRows = [];

    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: 'verified-google-uid', email: 'pranay@example.com' }), { status: 200 });
      }
      if (u.includes('/rest/v1/profiles')) {
        return new Response(JSON.stringify([{ role: 'management' }]), { status: 200 });
      }
      if (u.includes('/rest/v1/hackathon_registrations') && (!opts.method || opts.method === 'GET')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (u.includes('/rest/v1/hackathon_registrations') && opts.method === 'POST') {
        const body = JSON.parse(opts.body);
        insertedRows.push(body);
        return new Response(JSON.stringify([body]), { status: 201 });
      }
      if (u.includes('/rest/v1/hackathon_registrations') && opts.method === 'PATCH') {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (u.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'google-access-tok', expires_in: 3600 }), { status: 200 });
      }
      if (u.includes('sheets.googleapis.com') && u.includes('A1:Z1')) {
        return new Response(JSON.stringify({ values: [['Registration ID']] }), { status: 200 });
      }
      if (u.includes('sheets.googleapis.com') && u.includes('A2:A')) {
        return new Response(JSON.stringify({ values: [] }), { status: 200 });
      }
      if (u.includes('sheets.googleapis.com') && u.includes(':append')) {
        appendedSheetRows.push(JSON.parse(opts.body));
        return new Response(JSON.stringify({ updates: { updatedRows: 1 } }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    };

    try {
      const res = await handleHackathonRegistration({
        body: createValidPayload(),
        authHeader: 'Bearer valid-jwt',
        env: createBaseEnv(),
      });
      assert.equal(res.statusCode, 201);
      assert.equal(res.body.ok, true);
      assert.equal(insertedRows.length, 1);
      assert.equal(insertedRows[0].user_id, 'verified-google-uid');
      assert.equal(insertedRows[0].total_fee, 300);
      assert.equal(insertedRows[0].payment_status, 'Pending');
      assert.equal(res.body.sheetsSync.synced, true);
      assert.equal(appendedSheetRows.length, 1);
      assert.equal(appendedSheetRows[0].values[0][2], 'Quantum Builders');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('4. Rejects duplicate registration with 409 Conflict', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: 'verified-google-uid', email: 'pranay@example.com' }), { status: 200 });
      }
      if (u.includes('/rest/v1/profiles')) {
        return new Response(JSON.stringify([{ role: 'management' }]), { status: 200 });
      }
      if (u.includes('/rest/v1/hackathon_registrations')) {
        return new Response(JSON.stringify([{ id: 'TK-EVT-2026-11111', team_name: 'Quantum Builders', status: 'Submitted' }]), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    };

    try {
      const res = await handleHackathonRegistration({
        body: createValidPayload(),
        authHeader: 'Bearer valid-jwt',
        env: createBaseEnv(),
      });
      assert.equal(res.statusCode, 409);
      assert.equal(res.body.existingRegistrationId, 'TK-EVT-2026-11111');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('5. Preserves Supabase registration if Google Sheets fails and supports retry', async () => {
    const origFetch = globalThis.fetch;
    let shouldFailSheets = true;
    const unsyncedDbRow = {
      id: 'TK-EVT-2026-99999',
      created_at: '2026-12-02T00:00:00Z',
      team_name: 'Retry Squad',
      leader_name: 'Pranay Kumar',
      leader_email: 'pranay@example.com',
      leader_phone: '9876543210',
      leader_college: 'Chalapathi Institute',
      challenge_domain: 'Medical',
      challenge_name: 'ClaimCare AI',
      team_size: 2,
      participants: [{ name: 'Teammate 2', email: 't2@example.com', phone: '9876543212' }],
      payment_status: 'Pending',
      payment_reference: '',
      status: 'Submitted',
    };

    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: 'verified-google-uid', email: 'pranay@example.com' }), { status: 200 });
      }
      if (u.includes('/rest/v1/profiles')) {
        return new Response(JSON.stringify([{ role: 'management' }]), { status: 200 });
      }
      if (u.includes('/rest/v1/hackathon_registrations') && (!opts.method || opts.method === 'GET')) {
        if (u.includes('sheets_synced=eq.false')) {
          return new Response(JSON.stringify([unsyncedDbRow]), { status: 200 });
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (u.includes('/rest/v1/hackathon_registrations') && opts.method === 'POST') {
        const body = JSON.parse(opts.body);
        return new Response(JSON.stringify([body]), { status: 201 });
      }
      if (u.includes('/rest/v1/hackathon_registrations') && opts.method === 'PATCH') {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (u.includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'google-access-tok', expires_in: 3600 }), { status: 200 });
      }
      if (u.includes('sheets.googleapis.com')) {
        if (shouldFailSheets) {
          return new Response(JSON.stringify({ error: { message: 'Temporary Sheets 503' } }), { status: 503 });
        }
        if (u.includes('A1:Z1')) return new Response(JSON.stringify({ values: [['Registration ID']] }), { status: 200 });
        if (u.includes('A2:A')) return new Response(JSON.stringify({ values: [] }), { status: 200 });
        return new Response(JSON.stringify({ updates: { updatedRows: 1 } }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    };

    try {
      const res = await handleHackathonRegistration({
        body: createValidPayload(),
        authHeader: 'Bearer valid-jwt',
        env: createBaseEnv(),
      });
      assert.equal(res.statusCode, 201);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.sheetsSync.synced, false);

      shouldFailSheets = false;
      const retryRes = await handleRetryHackathonSheetsSync({
        authHeader: 'Bearer valid-jwt',
        env: createBaseEnv(),
      });
      assert.equal(retryRes.statusCode, 200);
      assert.equal(retryRes.body.results[0].synced, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
