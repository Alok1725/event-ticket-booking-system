import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AdminEventsPage } from '../../src/admin/AdminEventsPage';
import { ApiError } from '../../src/api/http';
import type { TicketEvent } from '../../src/api/types';
import { anEvent, deferred } from '../fixtures';
import { fakeApi, renderWithServices } from '../render';

const rock = anEvent({ id: 'e1', name: 'Rock Night', seatsAvailable: 12 });
const jazz = anEvent({ id: 'e2', code: 'JAZZ-1', name: 'Jazz Evening' });

function renderPage(overrides = {}, events: TicketEvent[] = [rock, jazz]) {
  const listEvents = vi.fn(() => Promise.resolve(events));
  renderWithServices(<AdminEventsPage />, { api: fakeApi({ listEvents, ...overrides }) });
  return { listEvents };
}

async function openRow(name: string) {
  return screen.findByRole('article', { name });
}

describe('AdminEventsPage', () => {
  it('shows a loading message, then each event with its admin actions', async () => {
    const pending = deferred<TicketEvent[]>();
    renderWithServices(<AdminEventsPage />, {
      api: fakeApi({ listEvents: vi.fn(() => pending.promise) }),
    });

    expect(screen.getByRole('heading', { level: 1, name: 'Manage events' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
    pending.resolve([rock, jazz]);

    const row = await openRow('Rock Night');
    expect(within(row).getByText('ROCK-26')).toBeInTheDocument();
    expect(within(row).getByText('12 seats left')).toBeInTheDocument();
    for (const action of ['Edit', 'Add seats', 'Delete']) {
      expect(within(row).getByRole('button', { name: action })).toBeInTheDocument();
    }
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
  });

  it('says so when there are no upcoming events', async () => {
    renderPage({}, []);

    expect(
      await screen.findByText('No upcoming events. Create one to get started.'),
    ).toBeInTheDocument();
  });

  it('shows a load error with a way to try again', async () => {
    const listEvents = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'))
      .mockResolvedValueOnce([rock]);
    renderWithServices(<AdminEventsPage />, { api: fakeApi({ listEvents }) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await openRow('Rock Night')).toBeInTheDocument();
  });

  it('creates an event, then confirms it and reloads the list', async () => {
    const createEvent = vi.fn(() => Promise.resolve(rock));
    const { listEvents } = renderPage({ createEvent }, [jazz]);
    await openRow('Jazz Evening');

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    const form = screen.getByRole('region', { name: 'New event' });
    await userEvent.type(within(form).getByLabelText('Code'), 'ROCK-26');
    await userEvent.type(within(form).getByLabelText('Name'), 'Rock Night');
    await userEvent.type(within(form).getByLabelText('Venue'), 'NSCI Dome');
    await userEvent.selectOptions(within(form).getByLabelText('Category'), 'concert');
    fireEvent.change(within(form).getByLabelText('Starts at'), {
      target: { value: '2030-06-01T19:30' },
    });
    await userEvent.type(within(form).getByLabelText('Price (₹)'), '1499');
    await userEvent.type(within(form).getByLabelText('Seats'), '100');
    await userEvent.click(within(form).getByRole('button', { name: 'Create event' }));

    expect(createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'ROCK-26', seatsAvailable: 100 }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Created Rock Night.');
    expect(screen.queryByRole('region', { name: 'New event' })).not.toBeInTheDocument();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('closes the new-event form on Cancel', async () => {
    renderPage();
    await openRow('Rock Night');

    await userEvent.click(screen.getByRole('button', { name: 'New event' }));
    await userEvent.click(
      within(screen.getByRole('region', { name: 'New event' })).getByRole('button', {
        name: 'Cancel',
      }),
    );

    expect(screen.queryByRole('region', { name: 'New event' })).not.toBeInTheDocument();
  });

  it('edits an event in its row, then confirms it and reloads the list', async () => {
    const updateEvent = vi.fn(() => Promise.resolve({ ...rock, name: 'Rock Night II' }));
    const { listEvents } = renderPage({ updateEvent });
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Edit' }));
    await userEvent.clear(within(row).getByLabelText('Name'));
    await userEvent.type(within(row).getByLabelText('Name'), 'Rock Night II');
    await userEvent.click(within(row).getByRole('button', { name: 'Save changes' }));

    expect(updateEvent).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({ name: 'Rock Night II', code: 'ROCK-26' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Saved Rock Night II.');
    expect(within(row).queryByLabelText('Name')).not.toBeInTheDocument();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('closes the edit form on Cancel', async () => {
    renderPage();
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Edit' }));
    await userEvent.click(within(row).getByRole('button', { name: 'Cancel' }));

    expect(within(row).queryByLabelText('Name')).not.toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('adds seats, then confirms it and reloads the list', async () => {
    const addSeats = vi.fn(() => Promise.resolve({ ...rock, seatsAvailable: 17 }));
    const { listEvents } = renderPage({ addSeats });
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Add seats' }));
    await userEvent.type(within(row).getByLabelText('Seats to add'), '5');
    await userEvent.click(within(row).getByRole('button', { name: 'Add' }));

    expect(addSeats).toHaveBeenCalledWith('e1', 5);
    expect(await screen.findByRole('status')).toHaveTextContent('Added 5 seats to Rock Night.');
    expect(within(row).queryByLabelText('Seats to add')).not.toBeInTheDocument();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('checks the number of seats to add, and shows a refusal from the server', async () => {
    const addSeats = vi.fn(() =>
      Promise.reject(new ApiError(400, 'VALIDATION_ERROR', 'seats: must be at most 100000')),
    );
    renderPage({ addSeats });
    const row = await openRow('Rock Night');
    await userEvent.click(within(row).getByRole('button', { name: 'Add seats' }));

    await userEvent.type(within(row).getByLabelText('Seats to add'), '0');
    await userEvent.click(within(row).getByRole('button', { name: 'Add' }));
    expect(within(row).getByRole('alert')).toHaveTextContent(
      'Enter a whole number of seats, 1 or more.',
    );
    expect(addSeats).not.toHaveBeenCalled();

    await userEvent.clear(within(row).getByLabelText('Seats to add'));
    await userEvent.type(within(row).getByLabelText('Seats to add'), '5');
    await userEvent.click(within(row).getByRole('button', { name: 'Add' }));
    expect(await within(row).findByText('seats: must be at most 100000')).toBeInTheDocument();
  });

  it('refuses a blank number of seats to add', async () => {
    const addSeats = vi.fn();
    renderPage({ addSeats });
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Add seats' }));
    await userEvent.click(within(row).getByRole('button', { name: 'Add' }));

    expect(within(row).getByRole('alert')).toHaveTextContent(
      'Enter a whole number of seats, 1 or more.',
    );
    expect(addSeats).not.toHaveBeenCalled();
  });

  it('closes the add-seats form on Cancel', async () => {
    renderPage();
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Add seats' }));
    await userEvent.click(within(row).getByRole('button', { name: 'Cancel' }));

    expect(within(row).queryByLabelText('Seats to add')).not.toBeInTheDocument();
  });

  it('asks before deleting, and Keep event changes nothing', async () => {
    const deleteEvent = vi.fn();
    renderPage({ deleteEvent });
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    expect(within(row).getByText('Delete Rock Night? This cannot be undone.')).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Keep event' }));

    expect(deleteEvent).not.toHaveBeenCalled();
    expect(within(row).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('deletes after confirming, then confirms it and reloads the list', async () => {
    const deleteEvent = vi.fn(() => Promise.resolve(undefined));
    const { listEvents } = renderPage({ deleteEvent });
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(row).getByRole('button', { name: 'Yes, delete' }));

    expect(deleteEvent).toHaveBeenCalledWith('e1');
    expect(await screen.findByRole('status')).toHaveTextContent('Deleted Rock Night.');
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('shows why the server refused a delete, e.g. the event has bookings', async () => {
    renderPage({
      deleteEvent: vi.fn(() =>
        Promise.reject(
          new ApiError(409, 'EVENT_HAS_BOOKINGS', 'This event has bookings and cannot be deleted'),
        ),
      ),
    });
    const row = await openRow('Rock Night');

    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(row).getByRole('button', { name: 'Yes, delete' }));

    expect(await within(row).findByRole('alert')).toHaveTextContent(
      'This event has bookings and cannot be deleted',
    );
    expect(within(row).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });
});
