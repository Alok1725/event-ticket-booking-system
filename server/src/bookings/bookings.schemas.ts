import { z } from 'zod';
import { MAX_SEATS } from '../events/events.schemas.js';

export const bookTicketsSchema = z.strictObject({
  // No event can have more than MAX_SEATS seats, so no booking can need more.
  tickets: z.number().int().min(1).max(MAX_SEATS),
});
