import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/http';
import type { Booking } from '../../src/api/types';
import { BookingForm } from '../../src/bookings/BookingForm';
import { aBooking, anEvent, deferred } from '../fixtures';
import { fakeApi, renderWithServices } from '../render';

const rock = anEvent({ id: 'e1', name: 'Rock Night', seatsAvailable: 12 });

function renderForm({
  event = rock,
  closed = false,
  bookEvent = vi.fn(() => Promise.resolve(aBooking())),
} = {}) {
  const onBooked = vi.fn();
  renderWithServices(<BookingForm event={event} closed={closed} onBooked={onBooked} />, {
    api: fakeApi({ bookEvent }),
  });
  return { onBooked, bookEvent };
}

async function chooseTickets(count: string) {
  const box = screen.getByLabelText('Tickets');
  await userEvent.clear(box);
  if (count) await userEvent.type(box, count);
}

describe('BookingForm', () => {
  it('starts at one ticket, with a Book button naming the event', () => {
    renderForm();

    expect(screen.getByLabelText('Tickets')).toHaveValue(1);
    expect(screen.getByRole('button', { name: 'Book Rock Night' })).toBeEnabled();
  });

  it('books the chosen number of tickets and reports the booking', async () => {
    const booking = aBooking({ tickets: 3 });
    const { onBooked, bookEvent } = renderForm({
      bookEvent: vi.fn(() => Promise.resolve(booking)),
    });

    await chooseTickets('3');
    await userEvent.click(screen.getByRole('button', { name: 'Book Rock Night' }));

    expect(bookEvent).toHaveBeenCalledWith('e1', 3);
    expect(onBooked).toHaveBeenCalledWith(booking);
  });

  it.each(['', '0', '1.5', '-2'])('refuses %j tickets without calling the API', async (count) => {
    const { bookEvent } = renderForm();

    await chooseTickets(count);
    await userEvent.click(screen.getByRole('button', { name: 'Book Rock Night' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter a whole number of tickets, 1 or more.',
    );
    expect(bookEvent).not.toHaveBeenCalled();
  });

  it('refuses more tickets than there are seats left', async () => {
    const { bookEvent } = renderForm();

    await chooseTickets('13');
    await userEvent.click(screen.getByRole('button', { name: 'Book Rock Night' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Only 12 seats left.');
    expect(bookEvent).not.toHaveBeenCalled();
  });

  it('says "1 seat" when only one is left', async () => {
    renderForm({ event: { ...rock, seatsAvailable: 1 } });

    await chooseTickets('2');
    await userEvent.click(screen.getByRole('button', { name: 'Book Rock Night' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Only 1 seat left.');
  });

  it('shows Booking… and blocks a second click while waiting', async () => {
    const pending = deferred<Booking>();
    renderForm({ bookEvent: vi.fn(() => pending.promise) });

    await userEvent.click(screen.getByRole('button', { name: 'Book Rock Night' }));

    expect(screen.getByRole('button', { name: /Booking…/ })).toBeDisabled();
    pending.resolve(aBooking());
    expect(await screen.findByRole('button', { name: 'Book Rock Night' })).toBeEnabled();
  });

  it("shows the server's reason when booking is refused, and lets the user retry", async () => {
    renderForm({
      bookEvent: vi.fn(() =>
        Promise.reject(new ApiError(409, 'INSUFFICIENT_SEATS', 'Not enough seats left')),
      ),
    });

    await userEvent.click(screen.getByRole('button', { name: 'Book Rock Night' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats left');
    expect(screen.getByRole('button', { name: 'Book Rock Night' })).toBeEnabled();
  });

  it('is disabled when the event is sold out', () => {
    renderForm({ event: { ...rock, seatsAvailable: 0 } });

    expect(screen.getByLabelText('Tickets')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Book Rock Night' })).toBeDisabled();
  });

  it('is disabled, and says booking is closed, once the event has started', () => {
    renderForm({ closed: true });

    expect(screen.getByLabelText('Tickets')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Book Rock Night' })).toBeDisabled();
    expect(screen.getByText('Booking closed')).toBeInTheDocument();
  });
});
