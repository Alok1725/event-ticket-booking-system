import type { Http } from './http';
import { FILTER_KEYS, type EventFilters, type Session, type TicketEvent } from './types';

export interface ApiClient {
  register(input: { name: string; email: string; password: string }): Promise<Session>;
  login(input: { email: string; password: string }): Promise<Session>;
  listEvents(): Promise<TicketEvent[]>;
  searchEvents(filters: EventFilters): Promise<TicketEvent[]>;
}

/** One typed function per endpoint, so screens never build URLs themselves. */
export function createApiClient(http: Http): ApiClient {
  return {
    register: (input) => http<Session>('POST', '/api/auth/register', input),
    login: (input) => http<Session>('POST', '/api/auth/login', input),
    listEvents: async () => (await http<{ events: TicketEvent[] }>('GET', '/api/events')).events,
    searchEvents: async (filters) => {
      const query = searchQuery(filters);
      const path = query ? `/api/events/search?${query}` : '/api/events/search';
      return (await http<{ events: TicketEvent[] }>('GET', path)).events;
    },
  };
}

/** Blank boxes are left out; keys keep a fixed order, so URLs are predictable. */
function searchQuery(filters: EventFilters): string {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key]?.trim();
    if (value) {
      params.set(key, value);
    }
  }
  return params.toString();
}
