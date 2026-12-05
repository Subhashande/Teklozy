import {
  syncHackathonRegistrationToSheet,
  syncClubApplicationToSheet,
} from '../../backend/server/sheetsHandler.js';
import {
  getProfileRole,
  verifySupabaseAccessToken,
} from '../../backend/server/supabaseAuth.js';

export async function handleManualSheetsSync({ body = {}, authHeader = '', env = process.env }) {
  const token = (authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return { statusCode: 401, body: { ok: false, error: 'Authentication required.' } };
  }

  const verifiedUser = await verifySupabaseAccessToken(token, env);
  if (!verifiedUser) {
    return { statusCode: 401, body: { ok: false, error: 'Invalid or expired access token.' } };
  }

  const role = await getProfileRole(verifiedUser.id, token, env);
  if (role !== 'management' && role !== 'admin') {
    return { statusCode: 403, body: { ok: false, error: 'Forbidden: management permissions required.' } };
  }

  const { type, payload } = body || {};
  if (!type || !payload) {
    return { statusCode: 400, body: { ok: false, error: 'Missing type or payload.' } };
  }

  if (type === 'hackathon') {
    if (!env.GOOGLE_HACKATHON_SHEET_ID) {
      return {
        statusCode: 200,
        body: { ok: false, skipped: true, reason: 'GOOGLE_HACKATHON_SHEET_ID is not configured yet.' },
      };
    }
    const result = await syncHackathonRegistrationToSheet(payload, env);
    return { statusCode: 200, body: { ok: true, result } };
  }

  if (type === 'club') {
    if (!env.GOOGLE_CLUBS_SHEET_ID) {
      return {
        statusCode: 200,
        body: { ok: false, skipped: true, reason: 'GOOGLE_CLUBS_SHEET_ID is not configured yet.' },
      };
    }
    const result = await syncClubApplicationToSheet(payload, env);
    return { statusCode: 200, body: { ok: true, result } };
  }

  return { statusCode: 400, body: { ok: false, error: `Unsupported sync type: ${type}` } };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
    const result = await handleManualSheetsSync({ body, authHeader, env: process.env });
    return res.status(result.statusCode).json(result.body);
  } catch (error) {
    console.error('[Sheets Sync Error]', error);
    return res.status(500).json({ ok: false, error: 'Google Sheets sync failed.' });
  }
}
