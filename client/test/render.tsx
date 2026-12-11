import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import type { ApiClient } from '../src/api/client';
import type { Session } from '../src/api/types';
import { ServicesContext } from '../src/services';
import { createSessionStore } from '../src/session/session-store';

/** An API whose every call fails loudly unless the test supplies it. */
export function fakeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  const unexpected = (name: string) =>
    vi.fn(() => Promise.reject(new Error(`unexpected call to api.${name}`)));
  return {
    register: unexpected('register'),
    login: unexpected('login'),
    listEvents: unexpected('listEvents'),
    searchEvents: unexpected('searchEvents'),
    ...overrides,
  };
}

export function renderWithServices(
  ui: ReactElement,
  { api = fakeApi(), session = null }: { api?: ApiClient; session?: Session | null } = {},
) {
  localStorage.clear();
  const sessionStore = createSessionStore(localStorage);
  if (session) {
    sessionStore.set(session);
  }
  const result = render(
    <ServicesContext.Provider value={{ api, sessionStore }}>{ui}</ServicesContext.Provider>,
  );
  return { ...result, api, sessionStore };
}
