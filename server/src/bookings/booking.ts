import type { TicketEvent } from '../events/event.js';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  /** Ticket price at booking time x tickets; later price changes do not touch it. */
  totalPaise: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface CancelRequest {
  bookingId: string;
  /** The logged-in user; only the user who booked may cancel. */
  userId: string;
}

export interface BookingRequest {
  userId: string;
  eventId: string;
  tickets: number;
}

/** What a booking list shows about its event. */
export type EventSummary = Pick<
  TicketEvent,
  'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'
>;

export interface BookingWithEvent extends Booking {
  event: EventSummary;
}
