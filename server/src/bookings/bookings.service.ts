import { eventNotFound } from '../events/event.js';
import type { Clock } from '../shared/clock.js';
import type { BookingRepository } from './booking.repository.js';
import type { Booking, BookingRequest } from './booking.js';

export class BookingsService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  async book(request: BookingRequest): Promise<Booking> {
    const booking = await this.bookings.book(request, this.clock.now());
    if (!booking) {
      throw eventNotFound();
    }
    return booking;
  }
}
