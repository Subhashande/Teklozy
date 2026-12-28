import crypto from 'node:crypto';
import { AppError } from './lib/errors.js';
import { request } from './lib/httpClient.js';

export function getSupabaseConfig(env = process.env) {
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = (
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const serviceRoleKey = (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !anonKey) {
    throw new Error('Supabase URL or Anon Key is not configured on the server.');
  }
  return { supabaseUrl, anonKey, serviceRoleKey };
}

/**
 * Returns the user, or null when the token is not valid. An outage throws instead, so that a
 * student who has just paid is told to retry rather than that their session has expired.
 */
export async function verifySupabaseAccessToken(accessToken, env = process.env) {
  if (!accessToken) return null;
  const { supabaseUrl, anonKey } = getSupabaseConfig(env);
  let res;
  try {
    res = await request(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
    });
  } catch (error) {
    console.error('[Auth] login check failed', error);
  }
  if (!res || res.status >= 500 || res.status === 429) {
    throw new AppError(503, 'We could not check your login right now. Please try again in a moment.');
  }
  if (!res.ok) return null;
  const user = await res.json();
  return user?.id ? user : null;
}

export async function authenticate(
  authHeader,
  env,
  missingMessage = 'Authentication required. Please log in first.'
) {
  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new AppError(401, missingMessage);
  const user = await verifySupabaseAccessToken(token, env);
  if (!user) throw new AppError(401, 'Your login session is invalid or expired. Please log in again.');
  return { user, token };
}

/** Like authenticate(), but also requires one of `roles` in the profiles table. */
export async function authorize(authHeader, env, roles, forbiddenMessage) {
  const session = await authenticate(authHeader, env);
  const role = await getProfileRole(session.user.id, session.token, env);
  if (!roles.includes(role)) throw new AppError(403, forbiddenMessage);
  return { ...session, role };
}

export function serviceHeaders(env = process.env) {
  const { serviceRoleKey } = getSupabaseConfig(env);
  if (!serviceRoleKey) {
    throw new Error('Supabase service key is not configured on the server.');
  }
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };
}

/** Falls back to the least-privileged role whenever the role cannot be read. */
export async function getProfileRole(userId, token, env = process.env) {
  if (!userId) return 'student';
  const { supabaseUrl, anonKey, serviceRoleKey } = getSupabaseConfig(env);
  try {
    const url = new URL(`${supabaseUrl}/rest/v1/profiles`);
    url.searchParams.set('select', 'role');
    url.searchParams.set('id', `eq.${userId}`);
    url.searchParams.set('limit', '1');
    const res = await request(url.toString(), {
      headers: serviceRoleKey
        ? serviceHeaders(env)
        : { apikey: anonKey, Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const rows = await res.json();
      return String(rows?.[0]?.role || 'student').toLowerCase();
    }
    console.error('[Auth] role lookup failed', res.status);
  } catch (error) {
    console.error('[Auth] role lookup failed', error);
  }
  return 'student';
}

export function generateRandomCode(length = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}
