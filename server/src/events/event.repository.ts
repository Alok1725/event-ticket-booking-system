import type pg from 'pg';
import { isUniqueViolation } from '../shared/db/pg-errors.js';
import { ConflictError } from '../shared/errors.js';
import type { NewEvent, TicketEvent } from './event.js';

// snake_case columns renamed to the camelCase fields of TicketEvent.
const EVENT_COLUMNS = `id, code, name, venue, category, starts_at AS "startsAt",
  price_paise AS "pricePaise", seats_available AS "seatsAvailable"`;

export interface EventRepository {
  create(event: NewEvent): Promise<TicketEvent>;
  /** Events starting strictly after `now`, soonest first. */
  listUpcoming(now: Date): Promise<TicketEvent[]>;
}

export class PgEventRepository implements EventRepository {
  constructor(private readonly pool: pg.Pool) {}

  async create(event: NewEvent): Promise<TicketEvent> {
    try {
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
    } catch (error) {
      throw translateCodeConflict(error, event.code);
    }
  }

  async listUpcoming(now: Date): Promise<TicketEvent[]> {
    // code breaks ties so events starting together always list in the same order.
    const { rows } = await this.pool.query<TicketEvent>(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE starts_at > $1
       ORDER BY starts_at, code`,
      [now],
    );
    return rows;
  }
}

// The unique constraint, not a prior SELECT, decides: it cannot be raced.
function translateCodeConflict(error: unknown, code: string): unknown {
  return isUniqueViolation(error, 'events_code_key')
    ? new ConflictError('EVENT_CODE_TAKEN', `Event code ${code} is already in use`)
    : error;
}
