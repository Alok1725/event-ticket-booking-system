import type pg from 'pg';
import type { NewEvent, TicketEvent } from './event.js';

// snake_case columns renamed to the camelCase fields of TicketEvent.
const EVENT_COLUMNS = `id, code, name, venue, category, starts_at AS "startsAt",
  price_paise AS "pricePaise", seats_available AS "seatsAvailable"`;

export interface EventRepository {
  create(event: NewEvent): Promise<TicketEvent>;
}

export class PgEventRepository implements EventRepository {
  constructor(private readonly pool: pg.Pool) {}

  async create(event: NewEvent): Promise<TicketEvent> {
    const { rows } = await this.pool.query<TicketEvent>(
      `INSERT INTO events (code, name, venue, category, starts_at, price_paise, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${EVENT_COLUMNS}`,
      [
        event.code,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.pricePaise,
        event.seatsAvailable,
      ],
    );
    return rows[0] as TicketEvent;
  }
}
