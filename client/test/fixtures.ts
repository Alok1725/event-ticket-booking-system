import type { TicketEvent } from '../src/api/types';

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
