import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../src/api/client';
import type { Http } from '../../src/api/http';
import { anEvent } from '../fixtures';

function clientReturning(body: unknown) {
  const http = vi.fn(() => Promise.resolve(body)) as unknown as Http & ReturnType<typeof vi.fn>;
  return { api: createApiClient(http), http };
}

const session = {
  token: 't',
  user: { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'user' },
};
const event = {
  id: 'e1',
  code: 'ROCK',
  name: 'Rock Night',
  venue: 'Arena',
  category: 'concert',
  startsAt: '2030-06-01T14:00:00.000Z',
  pricePaise: 50000,
  seatsAvailable: 10,
};

describe('createApiClient', () => {
  it('registers with POST /api/auth/register and returns the session', async () => {
    const { api, http } = clientReturning(session);
    const input = { name: 'Asha', email: 'asha@example.com', password: 'secret-pass' };

    await expect(api.register(input)).resolves.toEqual(session);
    expect(http).toHaveBeenCalledWith('POST', '/api/auth/register', input);
  });

  it('logs in with POST /api/auth/login and returns the session', async () => {
    const { api, http } = clientReturning(session);
    const input = { email: 'asha@example.com', password: 'secret-pass' };

    await expect(api.login(input)).resolves.toEqual(session);
    expect(http).toHaveBeenCalledWith('POST', '/api/auth/login', input);
  });

  it('lists upcoming events from GET /api/events', async () => {
    const { api, http } = clientReturning({ events: [event] });

    await expect(api.listEvents()).resolves.toEqual([event]);
    expect(http).toHaveBeenCalledWith('GET', '/api/events');
  });

  it('searches with only the filled-in filters in the query string', async () => {
    const { api, http } = clientReturning({ events: [event] });

    await expect(
      api.searchEvents({ name: 'rock night', venue: '  ', category: '', minPrice: '50000' }),
    ).resolves.toEqual([event]);
    expect(http).toHaveBeenCalledWith('GET', '/api/events/search?name=rock+night&minPrice=50000');
  });

  it('searches without a query string when no filter is filled in', async () => {
    const { api, http } = clientReturning({ events: [] });

    await api.searchEvents({ name: '' });

    expect(http).toHaveBeenCalledWith('GET', '/api/events/search');
  });

  describe('bookings', () => {
    const booking = {
      id: 'b1',
      eventId: 'e1',
      tickets: 2,
      totalPaise: 100000,
      status: 'confirmed',
      bookedAt: '2030-05-01T10:00:00.000Z',
      cancelledAt: null,
    };

    it('books tickets with POST /api/events/:id/book', async () => {
      const { api, http } = clientReturning({ booking });

      await expect(api.bookEvent('e1', 2)).resolves.toEqual(booking);
      expect(http).toHaveBeenCalledWith('POST', '/api/events/e1/book', { tickets: 2 });
    });

    it("lists the user's bookings from GET /api/bookings/me", async () => {
      const listed = { ...booking, event, canCancel: true };
      const { api, http } = clientReturning({ bookings: [listed] });

      await expect(api.myBookings()).resolves.toEqual([listed]);
      expect(http).toHaveBeenCalledWith('GET', '/api/bookings/me');
    });

    it('cancels with POST /api/bookings/:id/cancel', async () => {
      const cancelled = {
        ...booking,
        status: 'cancelled',
        cancelledAt: '2030-05-02T10:00:00.000Z',
      };
      const { api, http } = clientReturning({ booking: cancelled });

      await expect(api.cancelBooking('b1')).resolves.toEqual(cancelled);
      expect(http).toHaveBeenCalledWith('POST', '/api/bookings/b1/cancel');
    });

    it('escapes ids, so an odd id cannot change the path', async () => {
      const { api, http } = clientReturning({ booking });

      await api.cancelBooking('a/../b?x');

      expect(http).toHaveBeenCalledWith('POST', '/api/bookings/a%2F..%2Fb%3Fx/cancel');
    });
  });

  describe('admin events', () => {
    const { id: _id, seatsAvailable, ...details } = anEvent();

    it('creates with POST /api/events', async () => {
      const { api, http } = clientReturning({ event });

      await expect(api.createEvent({ ...details, seatsAvailable })).resolves.toEqual(event);
      expect(http).toHaveBeenCalledWith('POST', '/api/events', { ...details, seatsAvailable });
    });

    it('updates with PUT /api/events/:id', async () => {
      const { api, http } = clientReturning({ event });

      await expect(api.updateEvent('e1', details)).resolves.toEqual(event);
      expect(http).toHaveBeenCalledWith('PUT', '/api/events/e1', details);
    });

    it('deletes with DELETE /api/events/:id', async () => {
      const { api, http } = clientReturning(undefined);

      await expect(api.deleteEvent('e1')).resolves.toBeUndefined();
      expect(http).toHaveBeenCalledWith('DELETE', '/api/events/e1');
    });

    it('adds seats with POST /api/events/:id/add-seats', async () => {
      const { api, http } = clientReturning({ event });

      await expect(api.addSeats('e1', 5)).resolves.toEqual(event);
      expect(http).toHaveBeenCalledWith('POST', '/api/events/e1/add-seats', { seats: 5 });
    });
  });
});
