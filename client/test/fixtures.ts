import type { Booking, ListedBooking, TicketEvent } from '../src/api/types';

/** A valid event; spread and override fields per test. */
export function anEvent(overrides: Partial<TicketEvent> = {}): TicketEvent {
  return {
    id: 'e1',
    code: 'ROCK-26',
    name: 'Rock Night',
    venue: 'NSCI Dome, Mumbai',
    category: 'concert',
    startsAt: '2030-06-01T14:00:00.000Z',
    pricePaise: 149900,
    seatsAvailable: 12,
    ...overrides,
  };
}

/** A promise the test resolves or rejects when it chooses. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A confirmed booking; spread and override fields per test. */
export function aBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    eventId: 'e1',
    tickets: 2,
    totalPaise: 299800,
    status: 'confirmed',
    bookedAt: '2030-05-01T10:00:00.000Z',
    cancelledAt: null,
    ...overrides,
  };
}

/** A row of "My bookings" for Rock Night; override fields per test. */
export function aListedBooking(overrides: Partial<ListedBooking> = {}): ListedBooking {
  const { id, code, name, venue, category, startsAt } = anEvent();
  return {
    ...aBooking(),
    event: { id, code, name, venue, category, startsAt },
    canCancel: true,
    ...overrides,
  };
}
