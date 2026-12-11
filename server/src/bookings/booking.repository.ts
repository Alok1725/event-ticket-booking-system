import type pg from 'pg';
import { inTransaction } from '../shared/db/transaction.js';
import type {
  Booking,
  BookingRequest,
  BookingWithEvent,
  CancelRequest,
  EventSummary,
} from './booking.js';

/** Why the database refused a booking; the service turns each into an API error. */
export type BookingRefusal = 'event-not-found' | 'event-started' | 'insufficient-seats';

export type BookingResult = { booking: Booking } | { refused: BookingRefusal };

/** Why the database refused a cancellation. */
export type CancelRefusal =
  'booking-not-found' | 'not-booking-owner' | 'already-cancelled' | 'event-started';

export type CancelResult = { booking: Booking } | { refused: CancelRefusal };

export interface BookingRepository {
  /** Takes the seats and records a confirmed booking, or says why it could not. */
  book(request: BookingRequest, now: Date): Promise<BookingResult>;
  /** Cancels a booking and gives its seats back, or says why it could not. */
  cancel(request: CancelRequest, now: Date): Promise<CancelResult>;
  /** Every booking the user made, cancelled ones included, newest first. */
  listForUser(userId: string): Promise<BookingWithEvent[]>;
}

// Prefixed with the table name so queries that also read events (which has
// its own id) stay unambiguous.
const BOOKING_COLUMNS = `bookings.id, bookings.event_id AS "eventId", bookings.tickets,
  bookings.total_paise AS "totalPaise", bookings.status, bookings.booked_at AS "bookedAt",
  bookings.cancelled_at AS "cancelledAt"`;

// pg returns bigint as text so that it never loses precision silently.
type BookingRow = Omit<Booking, 'totalPaise'> & { totalPaise: string };

function toBooking(row: BookingRow): Booking {
  // Totals stay below 100,000 tickets x 100,000,000 paise = 10^13, far
  // inside the range a JavaScript number holds exactly (2^53).
  return { ...row, totalPaise: Number(row.totalPaise) };
}

type BookingWithEventRow = BookingRow & {
  eventCode: string;
  eventName: string;
  eventVenue: string;
  eventCategory: EventSummary['category'];
  eventStartsAt: Date;
};

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly pool: pg.Pool) {}

  book({ userId, eventId, tickets }: BookingRequest, now: Date): Promise<BookingResult> {
    // Seats and booking change together or not at all.
    return inTransaction(this.pool, async (client) => {
      // Check and take the seats in one statement. Parallel bookings queue
      // on the row lock, and PostgreSQL re-checks the WHERE against the row
      // as the previous booking left it, so the last seats cannot be sold twice.
      const { rows: events } = await client.query<{ pricePaise: number }>(
        `UPDATE events SET seats_available = seats_available - $2, updated_at = $3
         WHERE id = $1 AND seats_available >= $2 AND starts_at > $3
         RETURNING price_paise AS "pricePaise"`,
        [eventId, tickets, now],
      );
      const event = events[0];
      if (!event) {
        return { refused: await whyRefused(client, eventId, now) };
      }
      const { rows } = await client.query<BookingRow>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_paise, booked_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${BOOKING_COLUMNS}`,
        [userId, eventId, tickets, event.pricePaise * tickets, now],
      );
      return { booking: toBooking(rows[0] as BookingRow) };
    });
  }

  cancel({ bookingId, userId }: CancelRequest, now: Date): Promise<CancelResult> {
    // The booking and the seat count change together or not at all.
    return inTransaction(this.pool, async (client) => {
      // "Still confirmed" is part of the UPDATE, so of two parallel cancels
      // the second waits for the row lock, re-checks, and matches nothing.
      const { rows } = await client.query<BookingRow>(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = $3
         FROM events
         WHERE bookings.id = $1 AND bookings.user_id = $2 AND bookings.status = 'confirmed'
           AND events.id = bookings.event_id AND events.starts_at > $3
         RETURNING ${BOOKING_COLUMNS}`,
        [bookingId, userId, now],
      );
      const row = rows[0];
      if (!row) {
        return { refused: await whyCancelRefused(client, { bookingId, userId }, now) };
      }
      await client.query(
        `UPDATE events SET seats_available = seats_available + $2, updated_at = $3
         WHERE id = $1`,
        [row.eventId, row.tickets, now],
      );
      return { booking: toBooking(row) };
    });
  }

  async listForUser(userId: string): Promise<BookingWithEvent[]> {
    const { rows } = await this.pool.query<BookingWithEventRow>(
      `SELECT ${BOOKING_COLUMNS},
         events.code AS "eventCode", events.name AS "eventName", events.venue AS "eventVenue",
         events.category AS "eventCategory", events.starts_at AS "eventStartsAt"
       FROM bookings JOIN events ON events.id = bookings.event_id
       WHERE bookings.user_id = $1
       ORDER BY bookings.booked_at DESC, bookings.id`,
      [userId],
    );
    return rows.map(
      ({ eventCode, eventName, eventVenue, eventCategory, eventStartsAt, ...booking }) => ({
        ...toBooking(booking),
        event: {
          id: booking.eventId,
          code: eventCode,
          name: eventName,
          venue: eventVenue,
          category: eventCategory,
          startsAt: eventStartsAt,
        },
      }),
    );
  }
}

/** Runs only after the conditional UPDATE matched nothing, to report why. */
async function whyRefused(
  client: pg.PoolClient,
  eventId: string,
  now: Date,
): Promise<BookingRefusal> {
  const { rows } = await client.query<{ started: boolean }>(
    'SELECT starts_at <= $2 AS started FROM events WHERE id = $1',
    [eventId, now],
  );
  const event = rows[0];
  if (!event) {
    return 'event-not-found';
  }
  // Checked before seats: a started event stays unbookable even if seats are added.
  return event.started ? 'event-started' : 'insufficient-seats';
}

/** Runs only after the cancelling UPDATE matched nothing, to report why. */
async function whyCancelRefused(
  client: pg.PoolClient,
  { bookingId, userId }: CancelRequest,
  now: Date,
): Promise<CancelRefusal> {
  const { rows } = await client.query<{ userId: string; status: string; started: boolean }>(
    `SELECT bookings.user_id AS "userId", bookings.status, events.starts_at <= $2 AS started
     FROM bookings JOIN events ON events.id = bookings.event_id
     WHERE bookings.id = $1`,
    [bookingId, now],
  );
  const booking = rows[0];
  if (!booking) {
    return 'booking-not-found';
  }
  // Ownership first: someone else learns nothing about the booking's state.
  if (booking.userId !== userId) {
    return 'not-booking-owner';
  }
  if (booking.status === 'cancelled') {
    return 'already-cancelled';
  }
  return 'event-started';
}
