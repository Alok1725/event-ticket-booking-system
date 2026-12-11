import type { Http } from './http';
import {
  FILTER_KEYS,
  type Booking,
  type EventDetails,
  type EventFilters,
  type ListedBooking,
  type NewEvent,
  type Session,
  type TicketEvent,
} from './types';

export interface ApiClient {
  register(input: { name: string; email: string; password: string }): Promise<Session>;
  login(input: { email: string; password: string }): Promise<Session>;
  listEvents(): Promise<TicketEvent[]>;
  searchEvents(filters: EventFilters): Promise<TicketEvent[]>;
  bookEvent(eventId: string, tickets: number): Promise<Booking>;
  myBookings(): Promise<ListedBooking[]>;
  cancelBooking(bookingId: string): Promise<Booking>;
  createEvent(input: NewEvent): Promise<TicketEvent>;
  updateEvent(eventId: string, details: EventDetails): Promise<TicketEvent>;
  deleteEvent(eventId: string): Promise<void>;
  addSeats(eventId: string, seats: number): Promise<TicketEvent>;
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
    bookEvent: notYet,
    myBookings: notYet,
    cancelBooking: notYet,
    createEvent: notYet,
    updateEvent: notYet,
    deleteEvent: notYet,
    addSeats: notYet,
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

// RED stub: the tests for these endpoints come first.
function notYet(): Promise<never> {
  return Promise.reject(new Error('not implemented'));
}
