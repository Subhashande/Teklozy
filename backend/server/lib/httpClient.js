const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const SAFE_METHODS = new Set(['GET', 'HEAD']);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * fetch() with a time limit, plus retries where repeating the call cannot do harm.
 *
 * - Reads are retried on network errors, timeouts and temporary statuses.
 * - Writes are retried only on 429, where the other side has said it did not run the call.
 *   A timed-out write may have succeeded, so it is never repeated blindly.
 */
export async function request(url, options = {}) {
  const { timeoutMs = 8000, retries = 2, baseDelayMs = 150, ...init } = options;
  const isRead = SAFE_METHODS.has(String(init.method || 'GET').toUpperCase());

  for (let attempt = 0; ; attempt += 1) {
    const canRetry = attempt < retries;
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      const retryable = isRead ? RETRYABLE_STATUS.has(response.status) : response.status === 429;
      if (!retryable || !canRetry) return response;
    } catch (error) {
      if (!isRead || !canRetry) throw error;
    }
    // Exponential backoff with jitter, so many instances do not retry in step.
    await wait(baseDelayMs * 2 ** attempt * (0.5 + Math.random() / 2));
  }
}

/** Stops waiting after `ms`. The underlying work is not cancelled. */
export function withDeadline(promise, ms, message) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}
