import type { Clock } from '../shared/clock.js';
import { NotFoundError, ValidationError } from '../shared/errors.js';
import type { EventRepository } from './event.repository.js';
import type { EventDetails, EventSearch, NewEvent, TicketEvent } from './event.js';

export class EventsService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  create(event: NewEvent): Promise<TicketEvent> {
    this.assertStartsInFuture(event.startsAt);
    return this.events.create(event);
  }

  listUpcoming(): Promise<TicketEvent[]> {
    return this.events.listUpcoming(this.clock.now());
  }

  search(filters: EventSearch): Promise<TicketEvent[]> {
    return this.events.search(filters, this.clock.now());
  }

  async update(id: string, details: EventDetails): Promise<TicketEvent> {
    const current = foundOrThrow(await this.events.findById(id));
    // Admins may still edit an event that has started, but may not move its
    // start to a time that has already passed.
    if (details.startsAt.getTime() !== current.startsAt.getTime()) {
      this.assertStartsInFuture(details.startsAt);
    }
    // Can still be null if the event was deleted since the read above.
    return foundOrThrow(await this.events.update(id, details, this.clock.now()));
  }

  async delete(id: string): Promise<void> {
    if (!(await this.events.delete(id))) {
      throw eventNotFound();
    }
  }

  async addSeats(id: string, seats: number): Promise<TicketEvent> {
    return foundOrThrow(await this.events.addSeats(id, seats, this.clock.now()));
  }

  // "Started" means startsAt <= now: the same boundary booking will use.
  private assertStartsInFuture(startsAt: Date): void {
    if (startsAt.getTime() <= this.clock.now().getTime()) {
      throw new ValidationError('startsAt: the event must start in the future', 'EVENT_IN_PAST');
    }
  }
}

function eventNotFound(): NotFoundError {
  return new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
}

/** Repositories return null for "no event with this id"; the API answers 404. */
function foundOrThrow(event: TicketEvent | null): TicketEvent {
  if (!event) {
    throw eventNotFound();
  }
  return event;
}
