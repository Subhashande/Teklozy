import { getSupabaseConfig, serviceHeaders } from '../supabaseAuth.js';
import { AppError } from './errors.js';
import { request } from './httpClient.js';

const UNAVAILABLE = 'We could not reach the database. Please try again in a moment.';

export const UNIQUE_VIOLATION = '23505';
export const RAISED_BY_TRIGGER = 'P0001';
export const UNKNOWN_COLUMN = 'PGRST204';

/** Quotes a value for use inside a PostgREST or=() / in.() expression. */
export const quoteFilterValue = (value) => `"${String(value).replace(/(["\\])/g, '\\$1')}"`;

/**
 * Small data-access layer over Supabase's REST API. Handlers depend on this rather than on
 * URLs and headers. Pass `userToken` to run as that user (under row level security) when no
 * server key is configured.
 */
export function createDatabase(env, { userToken = null } = {}) {
  const { supabaseUrl, anonKey, serviceRoleKey } = getSupabaseConfig(env);
  if (!serviceRoleKey && !userToken) throw new AppError(503, 'This service is temporarily unavailable.');
  const headers = serviceRoleKey
    ? serviceHeaders(env)
    : { apikey: anonKey, Authorization: `Bearer ${userToken}`, 'Content-Type': 'application/json' };

  async function call(path, { params = {}, ...init } = {}) {
    const url = new URL(`${supabaseUrl}/rest/v1/${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    try {
      return await request(url.toString(), { ...init, headers: { ...headers, ...init.headers } });
    } catch (error) {
      console.error('[Database] request failed', path, error);
      throw new AppError(503, UNAVAILABLE);
    }
  }

  /** `handled` maps a database error code to a function that returns the value to use instead. */
  async function rows(response, path, handled = {}) {
    if (response.ok) {
      const data = await response.json().catch(() => null);
      return Array.isArray(data) ? data : [];
    }
    const error = await response.json().catch(() => ({}));
    if (handled[error.code]) return handled[error.code](error);
    console.error('[Database] error', path, response.status, error.code, error.message);
    throw new AppError(503, UNAVAILABLE);
  }

  const write = (method) => async (table, body, { params, handled } = {}) =>
    rows(
      await call(table, {
        method,
        params,
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(body),
      }),
      table,
      handled
    );

  return {
    select: async (table, params) => rows(await call(table, { params }), table),
    insert: write('POST'),
    update: write('PATCH'),
    async rpc(name, args) {
      const response = await call(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
      if (!response.ok) await rows(response, name);
    },
  };
}
