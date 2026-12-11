import { eventNotFound } from '../events/event.js';
import type { Clock } from '../shared/clock.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  type DomainError,
} from '../shared/errors.js';
import type { BookingRefusal, BookingRepository, CancelRefusal } from './booking.repository.js';
import type { Booking, BookingRequest, BookingWithEvent, CancelRequest } from './booking.js';

export type ListedBooking = BookingWithEvent & { canCancel: boolean };

const refusalErrors: Record<BookingRefusal, () => DomainError> = {
  'event-not-found': eventNotFound,
  'event-started': () =>
    new ConflictError(
      'EVENT_STARTED',
      'This event has already started and can no longer be booked',
    ),
  'insufficient-seats': () =>
    new ConflictError('INSUFFICIENT_SEATS', 'Not enough seats are available for this booking'),
};

const cancelRefusalErrors: Record<CancelRefusal, () => DomainError> = {
  'booking-not-found': () => new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found'),
  // 403, not 404: the decision made at the start. Ids are random uuids, so
  // admitting the booking exists reveals nothing useful.
  'not-booking-owner': () =>
    new ForbiddenError('NOT_BOOKING_OWNER', 'Only the person who made this booking can cancel it'),
  'already-cancelled': () =>
    new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled'),
  'event-started': () =>
    new ConflictError(
      'EVENT_STARTED',
      'This event has already started, so the booking can no longer be cancelled',
    ),
};

export class BookingsService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  async book(request: BookingRequest): Promise<Booking> {
    const result = await this.bookings.book(request, this.clock.now());
    if ('refused' in result) {
      throw refusalErrors[result.refused]();
    }
    return result.booking;
  }

  async cancel(request: CancelRequest): Promise<Booking> {
    const result = await this.bookings.cancel(request, this.clock.now());
    if ('refused' in result) {
      throw cancelRefusalErrors[result.refused]();
    }
    return result.booking;
  }

  async listForUser(userId: string): Promise<ListedBooking[]> {
    const now = this.clock.now();
    const bookings = await this.bookings.listForUser(userId);
    // The same rule the cancelling UPDATE enforces, shown up front so the
    // UI only offers Cancel where it will work.
    return bookings.map((booking) => ({
      ...booking,
      canCancel: booking.status === 'confirmed' && booking.event.startsAt > now,
    }));
  }
}
