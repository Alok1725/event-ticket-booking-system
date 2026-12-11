import { eventNotFound } from '../events/event.js';
import type { Clock } from '../shared/clock.js';
import { ConflictError, NotFoundError, type DomainError } from '../shared/errors.js';
import type { BookingRefusal, BookingRepository, CancelRefusal } from './booking.repository.js';
import type { Booking, BookingRequest } from './booking.js';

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

  async cancel(bookingId: string): Promise<Booking> {
    const result = await this.bookings.cancel(bookingId, this.clock.now());
    if ('refused' in result) {
      throw cancelRefusalErrors[result.refused]();
    }
    return result.booking;
  }
}
