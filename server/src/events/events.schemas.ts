import { z } from 'zod';
import { ValidationError } from '../shared/errors.js';
import { parse } from '../shared/validate.js';
import { CATEGORIES, type EventDetails, type EventSearch } from './event.js';

// Upper bounds keep values far inside PostgreSQL's 32-bit integer range.
export const MAX_PRICE_PAISE = 100_000_000; // ₹10,00,000
export const MAX_SEATS = 100_000;

// An offset is required: "19:30" alone would depend on the server's time zone.
const isoInstant = z.iso
  .datetime({ offset: true, error: 'must be an ISO 8601 date-time with a time zone offset' })
  .transform((value) => new Date(value));

/** Fields an admin can set when creating or (later) updating an event. */
export const eventDetailsShape = {
  // Normalised so "rock-26" and "ROCK-26" are the same code.
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'must be 3-20 letters, digits or hyphens'),
  name: z.string().trim().min(1, 'is required').max(200, 'must be at most 200 characters'),
  venue: z.string().trim().min(1, 'is required').max(200, 'must be at most 200 characters'),
  category: z.enum(CATEGORIES),
  startsAt: isoInstant,
  pricePaise: z
    .number()
    .int('must be a whole number of paise')
    .min(0, 'must not be negative')
    .max(MAX_PRICE_PAISE, `must be at most ${String(MAX_PRICE_PAISE)}`),
};

const updateEventSchema = z.strictObject(eventDetailsShape);

/**
 * Parses a PUT body. Seats get their own error rather than the generic
 * "unrecognized key": they change only through booking, cancelling and
 * add-seats, and the message should say where to go instead.
 */
export function parseEventUpdate(body: unknown): EventDetails {
  if (typeof body === 'object' && body !== null && 'seatsAvailable' in body) {
    throw new ValidationError(
      'seatsAvailable cannot be changed here; use POST /api/events/:id/add-seats',
      'SEATS_NOT_EDITABLE',
    );
  }
  return parse(updateEventSchema, body);
}

export const createEventSchema = z.strictObject({
  ...eventDetailsShape,
  seatsAvailable: z
    .number()
    .int('must be a whole number')
    .min(1, 'must be at least 1')
    .max(MAX_SEATS, `must be at most ${String(MAX_SEATS)}`),
});

export const addSeatsSchema = z.strictObject({
  seats: z
    .number()
    .int('must be a whole number')
    .min(1, 'must be at least 1')
    .max(MAX_SEATS, `must be at most ${String(MAX_SEATS)}`),
});

// Query values are text. Only plain digits are accepted, because Number()
// would also take "1e5", " 5" or "0x10".
const pricePaiseParam = z
  .string()
  .regex(/^\d+$/, 'must be a whole number of paise')
  .transform(Number)
  .pipe(z.number().max(MAX_PRICE_PAISE));

const searchEventsSchema = z
  .strictObject({
    name: z.string().optional(),
    venue: z.string().optional(),
    category: z.enum(CATEGORIES).optional(),
    from: isoInstant.optional(),
    to: isoInstant.optional(),
    minPrice: pricePaiseParam.optional(),
    maxPrice: pricePaiseParam.optional(),
  })
  // Both ends are inclusive, so equal ends are a valid (narrow) range.
  // from/to are compared as instants, so their offsets do not matter.
  .refine(({ from, to }) => !(from && to && to.getTime() < from.getTime()), {
    path: ['to'],
    error: 'must not be before from',
  })
  .refine(
    ({ minPrice, maxPrice }) =>
      minPrice === undefined || maxPrice === undefined || maxPrice >= minPrice,
    { path: ['maxPrice'], error: 'must not be below minPrice' },
  );

/**
 * A search form sends its empty boxes too (?category=&minPrice=). A blank
 * value means "no filter", so it is dropped before validation.
 */
export function parseEventSearch(query: Record<string, unknown>): EventSearch {
  const given = Object.entries(query).filter(
    ([, value]) => typeof value !== 'string' || value.trim() !== '',
  );
  return parse(searchEventsSchema, Object.fromEntries(given));
}
