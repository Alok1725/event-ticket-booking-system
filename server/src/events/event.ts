import { NotFoundError } from '../shared/errors.js';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Named TicketEvent because Node already defines a global `Event` type. */
export interface TicketEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  pricePaise: number;
  seatsAvailable: number;
}

export type NewEvent = Omit<TicketEvent, 'id'>;

/** Optional search filters; every one that is set must match (AND). */
export interface EventSearch {
  name?: string | undefined;
  venue?: string | undefined;
  category?: Category | undefined;
  from?: Date | undefined;
  to?: Date | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
}

/** What PUT may change: everything except the id and the seat count. */
export type EventDetails = Omit<NewEvent, 'seatsAvailable'>;

export function eventNotFound(): NotFoundError {
  return new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
}
