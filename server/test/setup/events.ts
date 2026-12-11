import type pg from 'pg';

/** A valid body for POST /api/events; spread and override fields per test. */
export function newEventBody() {
  return {
    code: 'ROCK-26',
    name: 'Rock Night',
    venue: 'Arena, Mumbai',
    category: 'concert',
    startsAt: '2030-06-01T19:30:00+05:30',
    pricePaise: 150000,
    seatsAvailable: 100,
  };
}

export interface InsertedEvent {
  id: string;
  code: string;
}

/**
 * Inserts an event straight into the database, bypassing the API's rules,
 * so tests can set up states the API refuses to create (e.g. past events).
 */
export async function insertEvent(
  pool: pg.Pool,
  values: {
    code: string;
    startsAt: string;
    seatsAvailable?: number;
    pricePaise?: number;
    name?: string;
    venue?: string;
    category?: string;
  },
): Promise<InsertedEvent> {
  const { rows } = await pool.query<InsertedEvent>(
    `INSERT INTO events (code, name, venue, category, starts_at, price_paise, seats_available)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, code`,
    [
      values.code,
      values.name ?? `${values.code} night`,
      values.venue ?? 'Arena',
      values.category ?? 'concert',
      values.startsAt,
      values.pricePaise ?? 50000,
      values.seatsAvailable ?? 10,
    ],
  );
  return rows[0] as InsertedEvent;
}
