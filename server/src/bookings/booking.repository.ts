import type pg from 'pg';
import { inTransaction } from '../shared/db/transaction.js';
import type { Booking, BookingRequest } from './booking.js';

export interface BookingRepository {
  /** Takes the seats and records a confirmed booking; null if the event does not exist. */
  book(request: BookingRequest, now: Date): Promise<Booking | null>;
}

const BOOKING_COLUMNS = `id, event_id AS "eventId", tickets, total_paise AS "totalPaise",
  status, booked_at AS "bookedAt", cancelled_at AS "cancelledAt"`;

// pg returns bigint as text so that it never loses precision silently.
type BookingRow = Omit<Booking, 'totalPaise'> & { totalPaise: string };

function toBooking(row: BookingRow): Booking {
  // Totals stay below 100,000 tickets x 100,000,000 paise = 10^13, far
  // inside the range a JavaScript number holds exactly (2^53).
  return { ...row, totalPaise: Number(row.totalPaise) };
}

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly pool: pg.Pool) {}

  book({ userId, eventId, tickets }: BookingRequest, now: Date): Promise<Booking | null> {
    // Seats and booking change together or not at all.
    return inTransaction(this.pool, async (client) => {
      const { rows: events } = await client.query<{ pricePaise: number }>(
        `UPDATE events SET seats_available = seats_available - $2, updated_at = $3
         WHERE id = $1
         RETURNING price_paise AS "pricePaise"`,
        [eventId, tickets, now],
      );
      const event = events[0];
      if (!event) {
        return null;
      }
      const { rows } = await client.query<BookingRow>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_paise, booked_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${BOOKING_COLUMNS}`,
        [userId, eventId, tickets, event.pricePaise * tickets, now],
      );
      return toBooking(rows[0] as BookingRow);
    });
  }
}
