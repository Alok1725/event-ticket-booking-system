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

export interface BookingRequest {
  userId: string;
  eventId: string;
  tickets: number;
}
