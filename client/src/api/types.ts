// Shapes of the API's JSON. Dates arrive as ISO strings; money as whole paise.

export type Role = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Session {
  token: string;
  user: User;
}

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface TicketEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  pricePaise: number;
  seatsAvailable: number;
}

export const FILTER_KEYS = [
  'name',
  'venue',
  'category',
  'from',
  'to',
  'minPrice',
  'maxPrice',
] as const;

/** Search form values, as typed; blank means "no filter". */
export type EventFilters = Partial<Record<(typeof FILTER_KEYS)[number], string>>;

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  /** Price at booking time x tickets; later price changes do not touch it. */
  totalPaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

/** A row of "My bookings": the booking, its event, and whether Cancel will work. */
export interface ListedBooking extends Booking {
  event: Pick<TicketEvent, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;
  canCancel: boolean;
}

/** What an admin edits; seats change only through booking, cancelling and add-seats. */
export type EventDetails = Omit<TicketEvent, 'id' | 'seatsAvailable'>;

export type NewEvent = EventDetails & { seatsAvailable: number };

// The API's limits, checked in forms too so mistakes show before sending.
export const MAX_PRICE_PAISE = 100_000_000; // ₹10,00,000
export const MAX_SEATS = 100_000;
