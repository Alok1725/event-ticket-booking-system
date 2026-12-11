export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface HttpOptions {
  /** The current session's token, or null when logged out. */
  getToken: () => string | null;
  /** Called on any 401, e.g. so an expired session logs out. */
  onUnauthorized?: () => void;
  fetchFn?: typeof fetch;
}

export type Http = <T>(method: string, path: string, body?: unknown) => Promise<T>;

export function createHttp(_options: HttpOptions): Http {
  return () => Promise.reject(new Error('not implemented'));
}
