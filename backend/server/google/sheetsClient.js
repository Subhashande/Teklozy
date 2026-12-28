import crypto from 'node:crypto';
import { request } from '../lib/httpClient.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

/** One token per service account, shared by every request that this instance serves. */
const tokens = new Map();

function base64UrlEncode(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function getServiceAccountConfig(env = process.env) {
  const clientEmail = (env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const privateKey = (env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (!clientEmail || !privateKey) {
    throw new Error('Google Service Account credentials (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY) are not configured.');
  }
  return { clientEmail, privateKey };
}

export function sanitizeSheetCell(value) {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

async function requestAccessToken({ clientEmail, privateKey }) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
      aud: TOKEN_URL,
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );
  const unsignedJwt = `${header}.${claimSet}`;
  const signature = base64UrlEncode(crypto.createSign('RSA-SHA256').update(unsignedJwt).sign(privateKey));

  const res = await request(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsignedJwt}.${signature}`,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Failed to obtain Google OAuth access token.');
  }
  return { value: data.access_token, expiresAt: nowSec + (data.expires_in || 3600) };
}

export async function getGoogleAccessToken(env = process.env) {
  const account = getServiceAccountConfig(env);
  const cached = tokens.get(account.clientEmail);
  if (cached && (cached.pending || cached.expiresAt > Date.now() / 1000 + 60)) {
    return cached.pending || cached.value;
  }
  // Requests that arrive together share this one call instead of each asking Google.
  const pending = requestAccessToken(account).then(
    (token) => {
      tokens.set(account.clientEmail, token);
      return token.value;
    },
    (error) => {
      tokens.delete(account.clientEmail);
      throw error;
    }
  );
  tokens.set(account.clientEmail, { pending });
  return pending;
}

/** Calls the Sheets API and throws on any failure, so a failed write is never reported as done. */
export async function sheetsApi(path, { method = 'GET', body, env = process.env } = {}) {
  const send = async () =>
    request(`${SHEETS_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await getGoogleAccessToken(env)}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  let res = await send();
  if (res.status === 401) {
    tokens.delete(getServiceAccountConfig(env).clientEmail); // Revoked early: get a new one, once.
    res = await send();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error?.message || `Google Sheets answered ${res.status}.`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const valuesPath = (spreadsheetId, tab, range) =>
  `/${spreadsheetId}/values/${encodeURIComponent(tab)}!${range}`;
