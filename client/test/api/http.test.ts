import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createHttp } from '../../src/api/http';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function setup(response: Response | Error, token: string | null = 'abc.def.ghi') {
  const fetchFn = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  const onUnauthorized = vi.fn();
  const http = createHttp({ getToken: () => token, onUnauthorized, fetchFn });
  return { http, fetchFn, onUnauthorized };
}

describe('createHttp', () => {
  it('sends a JSON body with the bearer token and returns the parsed JSON', async () => {
    const { http, fetchFn } = setup(jsonResponse(201, { booking: { id: 'b1' } }));

    const result = await http('POST', '/api/events/e1/book', { tickets: 2 });

    expect(result).toEqual({ booking: { id: 'b1' } });
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe('/api/events/e1/book');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"tickets":2}');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer abc.def.ghi');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
  });

  it('sends no Authorization header and no body when there is neither', async () => {
    const { http, fetchFn } = setup(jsonResponse(200, { events: [] }), null);

    await http('GET', '/api/events');

    const init = fetchFn.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);
    expect(init?.body).toBeUndefined();
  });

  it('resolves to undefined for 204 No Content', async () => {
    const { http } = setup(new Response(null, { status: 204 }));

    await expect(http('DELETE', '/api/events/e1')).resolves.toBeUndefined();
  });

  it("turns the API's error body into an ApiError with its status, code and message", async () => {
    const { http } = setup(
      jsonResponse(409, { error: { code: 'INSUFFICIENT_SEATS', message: 'Not enough seats' } }),
    );

    const error = await http('POST', '/api/events/e1/book', { tickets: 9 }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_SEATS',
      message: 'Not enough seats',
    });
  });

  it('gives a readable ApiError when an error response is not JSON (e.g. a proxy page)', async () => {
    const { http } = setup(new Response('<html>Bad Gateway</html>', { status: 502 }));

    await expect(http('GET', '/api/events')).rejects.toMatchObject({
      status: 502,
      code: 'HTTP_ERROR',
      message: 'The server responded with an error (502). Please try again.',
    });
  });

  it('gives a NETWORK_ERROR ApiError when the server cannot be reached', async () => {
    const { http } = setup(new TypeError('Failed to fetch'));

    await expect(http('GET', '/api/events')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Could not reach the server. Check your connection and try again.',
    });
  });

  it('reports a 401 through onUnauthorized, and still rejects', async () => {
    const { http, onUnauthorized } = setup(
      jsonResponse(401, {
        error: { code: 'UNAUTHENTICATED', message: 'Missing or invalid token' },
      }),
    );

    await expect(http('GET', '/api/bookings/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  describe('without an injected fetch', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("uses the browser's fetch", async () => {
      const browserFetch = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse(200, { ok: 1 })));
      vi.stubGlobal('fetch', browserFetch);
      const http = createHttp({ getToken: () => null });

      await expect(http('GET', '/api/health')).resolves.toEqual({ ok: 1 });
      expect(browserFetch).toHaveBeenCalledOnce();
    });
  });
});
