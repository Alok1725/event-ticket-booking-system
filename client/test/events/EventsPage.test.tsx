import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/http';
import type { TicketEvent } from '../../src/api/types';
import { EventsPage } from '../../src/events/EventsPage';
import { aBooking, anEvent, deferred } from '../fixtures';
import { fakeApi, renderWithServices } from '../render';

const rock = anEvent({ id: 'e1', name: 'Rock Night' });
const jazz = anEvent({ id: 'e2', code: 'JAZZ-1', name: 'Jazz Evening' });

describe('EventsPage', () => {
  it('shows a loading message, then every upcoming event as a card', async () => {
    const pending = deferred<TicketEvent[]>();
    renderWithServices(<EventsPage />, {
      api: fakeApi({ listEvents: vi.fn(() => pending.promise) }),
    });

    expect(screen.getByRole('heading', { level: 1, name: 'Upcoming events' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');

    pending.resolve([rock, jazz]);

    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
    expect(screen.queryByText('Loading events…')).not.toBeInTheDocument();
  });

  it('says so when there are no upcoming events', async () => {
    renderWithServices(<EventsPage />, {
      api: fakeApi({ listEvents: vi.fn(() => Promise.resolve([])) }),
    });

    expect(await screen.findByText('No upcoming events yet. Check back soon.')).toBeInTheDocument();
  });

  it('shows the error with a way to try again, which reloads the events', async () => {
    const listEvents = vi
      .fn<() => Promise<TicketEvent[]>>()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce([rock]);
    renderWithServices(<EventsPage />, { api: fakeApi({ listEvents }) });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not reach the server.');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('shows a generic message for an unexpected error', async () => {
    renderWithServices(<EventsPage />, {
      api: fakeApi({ listEvents: vi.fn(() => Promise.reject(new Error('boom'))) }),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
  });

  it('searches with the form and shows only the matching events', async () => {
    const searchEvents = vi.fn(() => Promise.resolve([jazz]));
    renderWithServices(<EventsPage />, {
      api: fakeApi({ listEvents: vi.fn(() => Promise.resolve([rock, jazz])), searchEvents }),
    });
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText('Event name'), 'jazz');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
    expect(searchEvents).toHaveBeenCalledWith(expect.objectContaining({ name: 'jazz' }));
  });

  it('says so when nothing matches the search', async () => {
    renderWithServices(<EventsPage />, {
      api: fakeApi({
        listEvents: vi.fn(() => Promise.resolve([rock])),
        searchEvents: vi.fn(() => Promise.resolve([])),
      }),
    });
    await screen.findByRole('article', { name: 'Rock Night' });

    await userEvent.type(screen.getByLabelText('Venue'), 'Atlantis');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(
      await screen.findByText('No events match your search. Try removing a filter.'),
    ).toBeInTheDocument();
  });

  it('goes back to the full list when the search is cleared', async () => {
    const listEvents = vi.fn(() => Promise.resolve([rock, jazz]));
    renderWithServices(<EventsPage />, {
      api: fakeApi({ listEvents, searchEvents: vi.fn(() => Promise.resolve([jazz])) }),
    });
    await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.type(screen.getByLabelText('Event name'), 'jazz');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('ignores a slow earlier response that arrives after a newer one', async () => {
    const slowList = deferred<TicketEvent[]>();
    renderWithServices(<EventsPage />, {
      api: fakeApi({
        listEvents: vi.fn(() => slowList.promise),
        searchEvents: vi.fn(() => Promise.resolve([jazz])),
      }),
    });

    await userEvent.type(screen.getByLabelText('Event name'), 'jazz');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('article', { name: 'Jazz Evening' });
    slowList.resolve([rock]);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
  });

  it('confirms a booking, links to My bookings, and refreshes the seat counts', async () => {
    const listEvents = vi
      .fn()
      .mockResolvedValueOnce([rock])
      .mockResolvedValueOnce([{ ...rock, seatsAvailable: 10 }]);
    renderWithServices(<EventsPage />, {
      api: fakeApi({
        listEvents,
        bookEvent: vi.fn(() => Promise.resolve(aBooking({ tickets: 2, totalPaise: 299800 }))),
      }),
    });

    const card = await screen.findByRole('article', { name: 'Rock Night' });
    await userEvent.clear(within(card).getByLabelText('Tickets'));
    await userEvent.type(within(card).getByLabelText('Tickets'), '2');
    await userEvent.click(within(card).getByRole('button', { name: 'Book Rock Night' }));

    const confirmation = await screen.findByRole('status');
    expect(confirmation).toHaveTextContent('Booked 2 tickets for Rock Night. Total ₹2,998.');
    expect(within(confirmation).getByRole('link', { name: 'See my bookings' })).toHaveAttribute(
      'href',
      '/bookings',
    );
    expect(await within(card).findByText('10 seats left')).toBeInTheDocument();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('says "1 ticket" for a single-ticket booking', async () => {
    renderWithServices(<EventsPage />, {
      api: fakeApi({
        listEvents: vi.fn(() => Promise.resolve([rock])),
        bookEvent: vi.fn(() => Promise.resolve(aBooking({ tickets: 1, totalPaise: 149900 }))),
      }),
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Book Rock Night' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booked 1 ticket for Rock Night. Total ₹1,499.',
    );
  });

  it('closes booking for an event that has already started', async () => {
    renderWithServices(<EventsPage />, {
      api: fakeApi({
        listEvents: vi.fn(() =>
          Promise.resolve([anEvent({ name: 'Rock Night', startsAt: '2020-01-01T10:00:00.000Z' })]),
        ),
      }),
    });

    const card = await screen.findByRole('article', { name: 'Rock Night' });
    expect(within(card).getByRole('button', { name: 'Book Rock Night' })).toBeDisabled();
  });
});
