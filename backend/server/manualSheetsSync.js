import { AppError, withAppErrors } from './lib/errors.js';
import { syncClubApplicationToSheet, syncHackathonRegistrationToSheet } from './sheetsHandler.js';
import { authorize } from './supabaseAuth.js';

/** Supporting another kind of record means adding a line here, not another branch below. */
const SYNC_TYPES = new Map([
  ['hackathon', { sheetKey: 'GOOGLE_HACKATHON_SHEET_ID', sync: syncHackathonRegistrationToSheet }],
  ['club', { sheetKey: 'GOOGLE_CLUBS_SHEET_ID', sync: syncClubApplicationToSheet }],
]);

export const handleManualSheetsSync = withAppErrors(async ({ body = {}, authHeader = '', env = process.env }) => {
  await authorize(authHeader, env, ['management', 'admin'], 'Forbidden: management permissions required.');

  const { type, payload } = body || {};
  if (!type || !payload) throw new AppError(400, 'Missing type or payload.');
  const target = SYNC_TYPES.get(type);
  if (!target) throw new AppError(400, `Unsupported sync type: ${type}`);
  if (!env[target.sheetKey]) {
    return { statusCode: 200, body: { ok: false, skipped: true, reason: `${target.sheetKey} is not configured yet.` } };
  }
  return { statusCode: 200, body: { ok: true, result: await target.sync(payload, env) } };
});
