import crypto from 'node:crypto';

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

export async function verifySupabaseAccessToken(accessToken, env = process.env) {
  if (!accessToken) {
    return null;
  }
  const { supabaseUrl, anonKey } = getSupabaseConfig(env);
  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    return null;
  }
  const user = await res.json();
  if (!user?.id) {
    return null;
  }
  return user;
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

export async function getProfileRole(userId, token, env = process.env) {
  if (!userId) return 'student';
  const { supabaseUrl, anonKey, serviceRoleKey } = getSupabaseConfig(env);
  try {
    const url = new URL(`${supabaseUrl}/rest/v1/profiles`);
    url.searchParams.set('select', 'role');
    url.searchParams.set('id', `eq.${userId}`);
    url.searchParams.set('limit', '1');
    const res = await fetch(url.toString(), {
      headers: serviceRoleKey
        ? serviceHeaders(env)
        : { apikey: anonKey, Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const rows = await res.json();
      const role = String(rows?.[0]?.role || 'student').toLowerCase();
      return role || 'student';
    }
  } catch {
    // ignore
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
