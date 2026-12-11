import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventForm } from '../../src/admin/EventForm';
import { ApiError } from '../../src/api/http';
import { anEvent, deferred } from '../fixtures';

// vite.config pins TZ to Asia/Kolkata, so 19:30 local is 14:00 UTC.

function renderCreate(onSave = vi.fn(() => Promise.resolve())) {
  const onCancel = vi.fn();
  render(<EventForm mode="create" onSave={onSave} onCancel={onCancel} />);
  return { onSave, onCancel };
}

async function fillValidEvent() {
  await userEvent.type(screen.getByLabelText('Code'), ' rock-26 ');
  await userEvent.type(screen.getByLabelText('Name'), ' Rock Night ');
  await userEvent.type(screen.getByLabelText('Venue'), 'NSCI Dome, Mumbai');
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'concert');
  setStartsAt('2030-06-01T19:30');
  await userEvent.type(screen.getByLabelText('Price (₹)'), '1499.50');
  await userEvent.type(screen.getByLabelText('Seats'), '200');
}

function setStartsAt(value: string) {
  fireEvent.change(screen.getByLabelText('Starts at'), { target: { value } });
}

async function replace(label: string, text: string) {
  await userEvent.clear(screen.getByLabelText(label));
  if (text) await userEvent.type(screen.getByLabelText(label), text);
}

describe('EventForm (create)', () => {
  it('sends a clean new event: code upper-cased, times as instants, money in paise', async () => {
    const { onSave } = renderCreate();

    await fillValidEvent();
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    expect(onSave).toHaveBeenCalledWith({
      code: 'ROCK-26',
      name: 'Rock Night',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      startsAt: '2030-06-01T14:00:00.000Z',
      pricePaise: 149950,
      seatsAvailable: 200,
    });
  });

  it.each([
    ['Code', 'r!', 'Code must be 3-20 letters, digits or hyphens.'],
    ['Name', '   ', 'Enter the event name.'],
    ['Venue', '', 'Enter the venue.'],
    ['Price (₹)', '12.345', 'Enter the price in rupees, like 1499 or 1499.50.'],
    ['Price (₹)', '1000001', 'The price can be at most ₹10,00,000.'],
    ['Seats', '0', 'Seats must be a whole number from 1 to 100000.'],
    ['Seats', '100001', 'Seats must be a whole number from 1 to 100000.'],
  ])('refuses a bad %s (%j) without saving', async (label, text, message) => {
    const { onSave } = renderCreate();
    await fillValidEvent();

    await replace(label, text);
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('asks for a category', async () => {
    const { onSave } = renderCreate();
    await fillValidEvent();

    await userEvent.selectOptions(screen.getByLabelText('Category'), '');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Choose a category.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('asks for a start time, and one in the future', async () => {
    const { onSave } = renderCreate();
    await fillValidEvent();

    setStartsAt('');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter when the event starts.');

    setStartsAt('2020-01-01T10:00');
    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));
    expect(screen.getByRole('alert')).toHaveTextContent('The event must start in the future.');

    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows Creating… while saving, then the server's reason if it refuses", async () => {
    const pending = deferred<undefined>();
    renderCreate(vi.fn(() => pending.promise));
    await fillValidEvent();

    await userEvent.click(screen.getByRole('button', { name: 'Create event' }));
    expect(screen.getByRole('button', { name: 'Creating…' })).toBeDisabled();

    pending.reject(new ApiError(409, 'EVENT_CODE_TAKEN', 'An event with this code already exists'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An event with this code already exists',
    );
    expect(screen.getByRole('button', { name: 'Create event' })).toBeEnabled();
  });

  it('calls onCancel from the Cancel button', async () => {
    const { onCancel, onSave } = renderCreate();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('EventForm (edit)', () => {
  const rock = anEvent({ startsAt: '2030-06-01T14:00:00.000Z', pricePaise: 149950 });

  function renderEdit(event = rock, onSave = vi.fn(() => Promise.resolve())) {
    render(<EventForm mode="edit" event={event} onSave={onSave} onCancel={vi.fn()} />);
    return { onSave };
  }

  it('starts from the current values and has no Seats box', () => {
    renderEdit();

    expect(screen.getByLabelText('Code')).toHaveValue('ROCK-26');
    expect(screen.getByLabelText('Name')).toHaveValue('Rock Night');
    expect(screen.getByLabelText('Venue')).toHaveValue('NSCI Dome, Mumbai');
    expect(screen.getByLabelText('Category')).toHaveValue('concert');
    expect(screen.getByLabelText('Starts at')).toHaveValue('2030-06-01T19:30');
    expect(screen.getByLabelText('Price (₹)')).toHaveValue('1499.50');
    expect(screen.queryByLabelText('Seats')).not.toBeInTheDocument();
  });

  it('sends the edited details, without seats', async () => {
    const { onSave } = renderEdit();

    await replace('Name', 'Rock Night II');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(onSave).toHaveBeenCalledWith({
      code: 'ROCK-26',
      name: 'Rock Night II',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      startsAt: '2030-06-01T14:00:00.000Z',
      pricePaise: 149950,
    });
  });

  it('lets a started event keep its start time, but not move to another past time', async () => {
    const started = anEvent({ startsAt: '2020-01-01T04:30:00.000Z' });
    const { onSave } = renderEdit(started);

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSave).toHaveBeenCalledTimes(1);

    setStartsAt('2020-01-02T10:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByRole('alert')).toHaveTextContent('The event must start in the future.');
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('shows Saving… while saving', async () => {
    const pending = deferred<undefined>();
    renderEdit(
      rock,
      vi.fn(() => pending.promise),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    pending.resolve(undefined);
  });
});
