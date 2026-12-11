import type { Http } from './http';
import type { EventFilters, Session, TicketEvent } from './types';

export interface ApiClient {
  register(input: { name: string; email: string; password: string }): Promise<Session>;
  login(input: { email: string; password: string }): Promise<Session>;
  listEvents(): Promise<TicketEvent[]>;
  searchEvents(filters: EventFilters): Promise<TicketEvent[]>;
}

export function createApiClient(_http: Http): ApiClient {
  const notImplemented = () => Promise.reject(new Error('not implemented'));
  return {
    register: notImplemented,
    login: notImplemented,
    listEvents: notImplemented,
    searchEvents: notImplemented,
  };
}
