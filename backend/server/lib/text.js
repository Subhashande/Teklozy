// Emoji and control characters are refused. Letters from every language, and the curly
// quotes and dashes that phone keyboards insert, are allowed.
const UNSUPPORTED = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Cc}|\uFE0F|\u20E3/u;
const EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i;

export const LIMITS = Object.freeze({ short: 120, medium: 200, long: 5000, email: 254, url: 300, list: 30 });

export const hasUnsupportedCharacters = (value) => UNSUPPORTED.test(String(value ?? ''));

/** Trimmed text, cut to `max`. */
export const text = (value, max = LIMITS.medium) => String(value ?? '').trim().slice(0, max);

export const optionalText = (value, max = LIMITS.medium) => text(value, max) || null;

export const normalizeEmail = (value) => String(value ?? '').trim().toLowerCase();

export const isEmail = (value) => value.length <= LIMITS.email && EMAIL.test(value);

/** Digits only, without an Indian country code or leading zero: "+91 98765-43210" -> "9876543210". */
export function normalizePhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export const isPhone = (value) => /^\d{10}$/.test(value);

/** Returns an http(s) URL or null, which keeps javascript: links out of the admin screens. */
export function webUrl(value) {
  const raw = text(value, LIMITS.url);
  if (!raw) return null;
  try {
    return ['http:', 'https:'].includes(new URL(raw).protocol) ? raw : null;
  } catch {
    return null;
  }
}

export const list = (value, max = LIMITS.list) => (Array.isArray(value) ? value.slice(0, max) : []);

export const textList = (value, max = LIMITS.medium) =>
  list(value).filter((item) => typeof item === 'string').map((item) => text(item, max)).filter(Boolean);
