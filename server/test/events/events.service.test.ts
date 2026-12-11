import { describe, expect, it, vi } from 'vitest';
import type { EventRepository } from '../../src/events/event.repository.js';
import type { TicketEvent } from '../../src/events/event.js';
import { EventsService } from '../../src/events/events.service.js';
import { NotFoundError } from '../../src/shared/errors.js';
import { TestClock } from '../setup/clock.js';

const existing: TicketEvent = {
  id: '6f1c2b1e-8f3a-4c55-9b0e-2a7d4e9c1f00',
  code: 'ROCK-26',
  name: 'Rock Night',
  venue: 'Arena',
  category: 'concert',
  startsAt: new Date('2030-06-01T14:00:00Z'),
  pricePaise: 50000,
  seatsAvailable: 10,
};

describe('EventsService.update', () => {
  it('responds not found if the event is deleted between reading and updating it', async () => {
    // A race a real database cannot reproduce on demand, so a fake stands in.
    const events: EventRepository = {
      create: vi.fn(),
      listUpcoming: vi.fn(),
      search: vi.fn(),
      findById: vi.fn(() => Promise.resolve(existing)),
      update: vi.fn(() => Promise.resolve(null)),
      delete: vi.fn(),
      addSeats: vi.fn(),
    };
    const service = new EventsService(events, new TestClock(new Date('2030-01-01T00:00:00Z')));
    const { id: _id, seatsAvailable: _seats, ...details } = existing;

    await expect(service.update(existing.id, details)).rejects.toBeInstanceOf(NotFoundError);
  });
});
