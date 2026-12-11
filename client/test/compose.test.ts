import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../src/api/types';
import { createServices } from '../src/compose';
import { SESSION_KEY } from '../src/session/session-store';

const session: Session = {
  token: 'abc.def.ghi',
  user: { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'user' },
};

function respondWith(status: number, body: unknown) {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
}

describe('createServices', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("sends the stored session's token with API requests", async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    const fetchFn = respondWith(200, { events: [] });
    const { api } = createServices(localStorage, fetchFn);

    await api.listEvents();

    const init = fetchFn.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer abc.def.ghi');
  });

  it('signs the user out when the API answers 401 (e.g. the token expired)', async () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    const fetchFn = respondWith(401, {
      error: { code: 'UNAUTHENTICATED', message: 'Missing or invalid authentication token' },
    });
    const { api, sessionStore } = createServices(localStorage, fetchFn);

    await expect(api.listEvents()).rejects.toMatchObject({ status: 401 });

    expect(sessionStore.get()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
