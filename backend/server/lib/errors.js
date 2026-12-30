/**
 * An error whose message is safe to show to the person using the site.
 * Anything that is not an AppError is treated as internal and never leaves the server.
 */
export class AppError extends Error {
  constructor(statusCode, message, extra = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.extra = extra;
  }

  toResult() {
    return { statusCode: this.statusCode, body: { ok: false, error: this.message, ...this.extra } };
  }
}

/** Wraps a use case so that expected failures become responses and unexpected ones still throw. */
export function withAppErrors(useCase) {
  return async (input) => {
    try {
      return await useCase(input);
    } catch (error) {
      if (error instanceof AppError) return error.toResult();
      throw error;
    }
  };
}
