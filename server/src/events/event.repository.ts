import type pg from 'pg';
import { escapeLike } from '../shared/db/like.js';
import { isRestrictViolation, isUniqueViolation } from '../shared/db/pg-errors.js';
import { ConflictError } from '../shared/errors.js';
import type { EventDetails, EventSearch, NewEvent, TicketEvent } from './event.js';

// snake_case columns renamed to the camelCase fields of TicketEvent.
const EVENT_COLUMNS = `id, code, name, venue, category, starts_at AS "startsAt",
  price_paise AS "pricePaise", seats_available AS "seatsAvailable"`;

export interface EventRepository {
  create(event: NewEvent): Promise<TicketEvent>;
  /** Events starting strictly after `now`, soonest first. */
  listUpcoming(now: Date): Promise<TicketEvent[]>;
  findById(id: string): Promise<TicketEvent | null>;
  /** Upcoming events matching every filter that is set, soonest first. */
  search(filters: EventSearch, now: Date): Promise<TicketEvent[]>;
  /** Replaces the editable details; null when no event has this id. */
  update(id: string, details: EventDetails, now: Date): Promise<TicketEvent | null>;
  /** True if an event was deleted, false if none had this id. */
  delete(id: string): Promise<boolean>;
  /** Adds seats atomically; null when no event has this id. */
  addSeats(id: string, seats: number, now: Date): Promise<TicketEvent | null>;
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

  async search(filters: EventSearch, now: Date): Promise<TicketEvent[]> {
    // One fixed query: each filter is "($n IS NULL OR condition)", so an unset
    // filter matches everything. Every value is a parameter, never spliced in.
    const { rows } = await this.pool.query<TicketEvent>(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE starts_at > $1
         AND ($2::text IS NULL OR name ILIKE '%' || $2 || '%' ESCAPE '\\')
         AND ($3::text IS NULL OR venue ILIKE '%' || $3 || '%' ESCAPE '\\')
         AND ($4::text IS NULL OR category = $4)
         AND ($5::timestamptz IS NULL OR starts_at >= $5)
         AND ($6::timestamptz IS NULL OR starts_at <= $6)
         AND ($7::int IS NULL OR price_paise >= $7)
         AND ($8::int IS NULL OR price_paise <= $8)
       ORDER BY starts_at, code`,
      [
        now,
        likeText(filters.name),
        likeText(filters.venue),
        filters.category,
        filters.from,
        filters.to,
        filters.minPrice,
        filters.maxPrice,
      ],
    );
    return rows;
  }

  async findById(id: string): Promise<TicketEvent | null> {
    const { rows } = await this.pool.query<TicketEvent>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  async update(id: string, details: EventDetails, now: Date): Promise<TicketEvent | null> {
    // seats_available is deliberately absent: only booking, cancelling and
    // add-seats may change it.
    try {
      const { rows } = await this.pool.query<TicketEvent>(
        `UPDATE events
       SET code = $2, name = $3, venue = $4, category = $5, starts_at = $6,
           price_paise = $7, updated_at = $8
       WHERE id = $1
       RETURNING ${EVENT_COLUMNS}`,
        [
          id,
          details.code,
          details.name,
          details.venue,
          details.category,
          details.startsAt,
          details.pricePaise,
          now,
        ],
      );
      return rows[0] ?? null;
    } catch (error) {
      throw translateCodeConflict(error, details.code);
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      const result = await this.pool.query('DELETE FROM events WHERE id = $1', [id]);
      return result.rowCount === 1;
    } catch (error) {
      throw translateHasBookings(error);
    }
  }

  async addSeats(id: string, seats: number, now: Date): Promise<TicketEvent | null> {
    // The database adds to the current value in one step. Reading the count,
    // adding in JavaScript and writing it back could lose a concurrent booking.
    const { rows } = await this.pool.query<TicketEvent>(
      `UPDATE events SET seats_available = seats_available + $2, updated_at = $3
       WHERE id = $1
       RETURNING ${EVENT_COLUMNS}`,
      [id, seats, now],
    );
    return rows[0] ?? null;
  }
}

function likeText(text: string | undefined): string | null {
  return text === undefined ? null : escapeLike(text);
}

// The foreign key, not a prior "any bookings?" SELECT, decides: a booking
// made between such a check and the DELETE could otherwise be orphaned.
function translateHasBookings(error: unknown): unknown {
  return isRestrictViolation(error, 'bookings_event_id_fkey')
    ? new ConflictError('EVENT_HAS_BOOKINGS', 'This event has bookings and cannot be deleted')
    : error;
}

// The unique constraint, not a prior SELECT, decides: it cannot be raced.
function translateCodeConflict(error: unknown, code: string): unknown {
  return isUniqueViolation(error, 'events_code_key')
    ? new ConflictError('EVENT_CODE_TAKEN', `Event code ${code} is already in use`)
    : error;
}
