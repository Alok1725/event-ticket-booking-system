import type { EventRepository } from './event.repository.js';
import type { NewEvent, TicketEvent } from './event.js';

export class EventsService {
  constructor(private readonly events: EventRepository) {}

  create(event: NewEvent): Promise<TicketEvent> {
    return this.events.create(event);
  }
}
