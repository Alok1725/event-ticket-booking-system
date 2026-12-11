import type { Clock } from '../shared/clock.js';
import { NotFoundError, ValidationError } from '../shared/errors.js';
import type { EventRepository } from './event.repository.js';
import type { EventDetails, NewEvent, TicketEvent } from './event.js';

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

  async update(id: string, details: EventDetails): Promise<TicketEvent> {
    const updated = await this.events.update(id, details, this.clock.now());
    if (!updated) {
      throw eventNotFound();
    }
    return updated;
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
