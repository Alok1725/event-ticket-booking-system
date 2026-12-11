import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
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
    bookEvent: unexpected('bookEvent'),
    myBookings: unexpected('myBookings'),
    cancelBooking: unexpected('cancelBooking'),
    createEvent: unexpected('createEvent'),
    updateEvent: unexpected('updateEvent'),
    deleteEvent: unexpected('deleteEvent'),
    addSeats: unexpected('addSeats'),
    ...overrides,
  };
}

export function renderWithServices(
  ui: ReactElement,
  {
    api = fakeApi(),
    session = null,
    route = '/',
  }: { api?: ApiClient; session?: Session | null; route?: string } = {},
) {
  localStorage.clear();
  const sessionStore = createSessionStore(localStorage);
  if (session) {
    sessionStore.set(session);
  }
  const result = render(
    <ServicesContext.Provider value={{ api, sessionStore }}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </ServicesContext.Provider>,
  );
  return { ...result, api, sessionStore };
}
