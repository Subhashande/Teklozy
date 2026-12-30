import crypto from 'node:crypto';
import { AppError } from './errors.js';

export const MAX_BODY_BYTES = 100 * 1024;

async function readStream(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new AppError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readJson(req) {
  let raw;
  try {
    raw = req.body; // On Vercel this is a getter that throws when the JSON is malformed.
  } catch {
    throw new AppError(400, 'Request body must be valid JSON.');
  }
  if (raw === undefined && typeof req[Symbol.asyncIterator] === 'function') raw = await readStream(req);
  if (Buffer.isBuffer(raw)) raw = raw.toString('utf8');

  const size = Buffer.byteLength(typeof raw === 'string' ? raw : JSON.stringify(raw ?? {}));
  if (size > MAX_BODY_BYTES) throw new AppError(413, 'Request is too large.');

  let body = raw ?? {};
  if (typeof raw === 'string') {
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      throw new AppError(400, 'Request body must be valid JSON.');
    }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a JSON object.');
  }
  return body;
}

function send(res, { statusCode, body }) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

/**
 * Turns a use case into an HTTP handler. Used by the Vercel functions in /api and by the
 * local dev server, so both behave the same.
 */
export function createApiHandler({ name, methods = ['POST'], run }) {
  return async function handler(req, res, env = process.env) {
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.setHeader('Allow', [...methods, 'OPTIONS'].join(', '));
      return res.end();
    }
    if (!methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '));
      return send(res, { statusCode: 405, body: { ok: false, error: 'Method not allowed' } });
    }
    try {
      const body = await readJson(req);
      const authHeader = req.headers?.authorization || '';
      return send(res, await run({ body, authHeader, env }));
    } catch (error) {
      if (error instanceof AppError) return send(res, error.toResult());
      const requestId = crypto.randomUUID();
      console.error(`[${name}] ${requestId}`, error);
      return send(res, {
        statusCode: 500,
        body: { ok: false, error: 'Something went wrong on our side. Please try again.', requestId },
      });
    }
  };
}
