import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/http';
import type { Booking, ListedBooking } from '../../src/api/types';
import { MyBookingsPage } from '../../src/bookings/MyBookingsPage';
import { aBooking, aListedBooking, anEvent, deferred } from '../fixtures';
import { fakeApi, renderWithServices } from '../render';

const jazzEvent = (() => {
  const { id, code, name, venue, category, startsAt } = anEvent({
    id: 'e2',
    code: 'JAZZ-1',
    name: 'Jazz Evening',
  });
  return { id, code, name, venue, category, startsAt };
})();

const rockBooking = aListedBooking({ id: 'b1', tickets: 2, totalPaise: 299800 });
const jazzBooking = aListedBooking({ id: 'b2', eventId: 'e2', event: jazzEvent, tickets: 1 });

function renderPage(bookings: ListedBooking[], overrides = {}) {
  renderWithServices(<MyBookingsPage />, {
    api: fakeApi({ myBookings: vi.fn(() => Promise.resolve(bookings)), ...overrides }),
  });
}

describe('MyBookingsPage', () => {
  it('shows a loading message, then each booking with its event, tickets, total and status', async () => {
    const pending = deferred<ListedBooking[]>();
    renderWithServices(<MyBookingsPage />, {
      api: fakeApi({ myBookings: vi.fn(() => pending.promise) }),
    });

    expect(screen.getByRole('heading', { level: 1, name: 'My bookings' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your bookings…');

    pending.resolve([rockBooking, jazzBooking]);

    const rock = await screen.findByRole('article', { name: 'Rock Night' });
    expect(within(rock).getByText('2 tickets')).toBeInTheDocument();
    expect(within(rock).getByText('₹2,998')).toBeInTheDocument();
    expect(within(rock).getByText('Confirmed')).toBeInTheDocument();
    expect(within(rock).getByText('NSCI Dome, Mumbai')).toBeInTheDocument();
    expect(within(rock).getByText(/Sat, 1 Jun,? 2030/)).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
  });

  it('keeps the order the server gives (newest first)', async () => {
    renderPage([jazzBooking, rockBooking]);

    await screen.findByRole('article', { name: 'Jazz Evening' });
    const names = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(names).toEqual(['Jazz Evening', 'Rock Night']);
  });

  it('says so, with a link to the events, when there are no bookings', async () => {
    renderPage([]);

    expect(await screen.findByText("You haven't booked anything yet.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
  });

  it('shows the error with a way to try again', async () => {
    const myBookings = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce([rockBooking]);
    renderWithServices(<MyBookingsPage />, { api: fakeApi({ myBookings }) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(myBookings).toHaveBeenCalledTimes(2);
  });

  it('offers Cancel only where the server says it will work', async () => {
    renderPage([
      rockBooking,
      aListedBooking({
        id: 'b2',
        event: jazzEvent,
        status: 'cancelled',
        cancelledAt: '2030-05-02T10:00:00.000Z',
        canCancel: false,
      }),
      aListedBooking({
        id: 'b3',
        event: { ...jazzEvent, name: 'Past Gig' },
        canCancel: false,
      }),
    ]);

    const rock = await screen.findByRole('article', { name: 'Rock Night' });
    expect(within(rock).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();

    const cancelled = screen.getByRole('article', { name: 'Jazz Evening' });
    expect(within(cancelled).getByText('Cancelled')).toBeInTheDocument();
    expect(within(cancelled).queryByRole('button')).not.toBeInTheDocument();

    const started = screen.getByRole('article', { name: 'Past Gig' });
    expect(within(started).getByText('Confirmed')).toBeInTheDocument();
    expect(
      within(started).getByText(
        'This event has started, so the booking can no longer be cancelled.',
      ),
    ).toBeInTheDocument();
    expect(within(started).queryByRole('button')).not.toBeInTheDocument();
  });

  it('asks before cancelling, and Keep booking changes nothing', async () => {
    const cancelBooking = vi.fn();
    renderPage([rockBooking], { cancelBooking });

    const rock = await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.click(within(rock).getByRole('button', { name: 'Cancel booking' }));
    expect(within(rock).getByText('Cancel these 2 tickets?')).toBeInTheDocument();

    await userEvent.click(within(rock).getByRole('button', { name: 'Keep booking' }));

    expect(within(rock).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
    expect(cancelBooking).not.toHaveBeenCalled();
  });

  it('cancels after confirming, then shows the booking as cancelled', async () => {
    const pending = deferred<Booking>();
    const cancelBooking = vi.fn(() => pending.promise);
    renderPage([rockBooking], { cancelBooking });

    const rock = await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.click(within(rock).getByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(within(rock).getByRole('button', { name: 'Yes, cancel' }));

    expect(cancelBooking).toHaveBeenCalledWith('b1');
    expect(within(rock).getByRole('button', { name: 'Cancelling…' })).toBeDisabled();

    pending.resolve(
      aBooking({ id: 'b1', status: 'cancelled', cancelledAt: '2030-05-02T10:00:00.000Z' }),
    );

    expect(await within(rock).findByText('Cancelled')).toBeInTheDocument();
    expect(within(rock).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your booking for Rock Night is cancelled.',
    );
  });

  it("shows the server's reason when cancelling is refused", async () => {
    renderPage([rockBooking], {
      cancelBooking: vi.fn(() =>
        Promise.reject(
          new ApiError(
            409,
            'EVENT_STARTED',
            'This event has already started and cannot be cancelled',
          ),
        ),
      ),
    });

    const rock = await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.click(within(rock).getByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(within(rock).getByRole('button', { name: 'Yes, cancel' }));

    expect(await within(rock).findByRole('alert')).toHaveTextContent(
      'This event has already started and cannot be cancelled',
    );
    expect(within(rock).getByText('Confirmed')).toBeInTheDocument();
  });

  it('asks about "this ticket" when the booking has just one', async () => {
    renderPage([jazzBooking]);

    const jazz = await screen.findByRole('article', { name: 'Jazz Evening' });
    await userEvent.click(within(jazz).getByRole('button', { name: 'Cancel booking' }));

    expect(within(jazz).getByText('Cancel this ticket?')).toBeInTheDocument();
  });

  it('leaves the other bookings as they were after a cancel', async () => {
    renderPage([rockBooking, jazzBooking], {
      cancelBooking: vi.fn(() => Promise.resolve(aBooking({ id: 'b1', status: 'cancelled' }))),
    });

    const rock = await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.click(within(rock).getByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(within(rock).getByRole('button', { name: 'Yes, cancel' }));
    await within(rock).findByText('Cancelled');

    const jazz = screen.getByRole('article', { name: 'Jazz Evening' });
    expect(within(jazz).getByText('Confirmed')).toBeInTheDocument();
    expect(within(jazz).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
  });
});
