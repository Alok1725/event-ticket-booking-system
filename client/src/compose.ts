import { createApiClient } from './api/client';
import { createHttp } from './api/http';
import type { Services } from './services';
import { createSessionStore } from './session/session-store';

/** Composition root: the one place that wires real implementations together. */
export function createServices(storage: Storage, fetchFn?: typeof fetch): Services {
  const sessionStore = createSessionStore(storage);
  const http = createHttp({
    getToken: () => sessionStore.get()?.token ?? null,
    // An expired or revoked token signs the user out; the router then
    // shows the sign-in page.
    onUnauthorized: sessionStore.clear,
    fetchFn,
  });
  return { api: createApiClient(http), sessionStore };
}
