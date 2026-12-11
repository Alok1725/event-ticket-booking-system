import type { Booking, TicketEvent } from '../api/types';

interface BookingFormProps {
  event: TicketEvent;
  /** True once the event has started: booking is then refused. */
  closed: boolean;
  onBooked: (booking: Booking) => void;
}

// RED stub: the tests come first.
export function BookingForm(_props: BookingFormProps) {
  return null;
}
