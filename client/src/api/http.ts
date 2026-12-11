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

/** A message fit to show the user for anything a request can throw. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

export interface HttpOptions {
  /** The current session's token, or null when logged out. */
  getToken: () => string | null;
  /** Called on any 401, e.g. so an expired session logs out. */
  onUnauthorized?: () => void;
  fetchFn?: typeof fetch;
}

export type Http = <T>(method: string, path: string, body?: unknown) => Promise<T>;

export function createHttp({
  getToken,
  onUnauthorized,
  // Wrapped, not passed as-is: browsers reject fetch called with another `this`.
  fetchFn = (input, init) => fetch(input, init),
}: HttpOptions): Http {
  return async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const headers = new Headers();
    const token = getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }

    let response: Response;
    try {
      response = await fetchFn(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'Could not reach the server. Check your connection and try again.',
      );
    }

    if (response.status === 401) {
      onUnauthorized?.();
    }
    if (!response.ok) {
      throw await toApiError(response);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  };
}

interface ErrorBody {
  error: { code: string; message: string };
}

function isErrorBody(value: unknown): value is ErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }
  const { error } = value;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

/** Uses the API's own code and message when the body has them. */
async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null);
  if (isErrorBody(body)) {
    return new ApiError(response.status, body.error.code, body.error.message);
  }
  return new ApiError(
    response.status,
    'HTTP_ERROR',
    `The server responded with an error (${String(response.status)}). Please try again.`,
  );
}
