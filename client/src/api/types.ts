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
