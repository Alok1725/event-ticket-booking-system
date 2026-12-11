import { z } from 'zod';
import { CATEGORIES } from './event.js';

// Upper bounds keep values far inside PostgreSQL's 32-bit integer range.
export const MAX_PRICE_PAISE = 100_000_000; // ₹10,00,000
export const MAX_SEATS = 100_000;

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
  // An offset is required: "19:30" alone would depend on the server's time zone.
  startsAt: z.iso
    .datetime({ offset: true, error: 'must be an ISO 8601 date-time with a time zone offset' })
    .transform((value) => new Date(value)),
  pricePaise: z
    .number()
    .int('must be a whole number of paise')
    .min(0, 'must not be negative')
    .max(MAX_PRICE_PAISE, `must be at most ${String(MAX_PRICE_PAISE)}`),
};

export const updateEventSchema = z.strictObject(eventDetailsShape);

export const createEventSchema = z.strictObject({
  ...eventDetailsShape,
  seatsAvailable: z
    .number()
    .int('must be a whole number')
    .min(1, 'must be at least 1')
    .max(MAX_SEATS, `must be at most ${String(MAX_SEATS)}`),
});
