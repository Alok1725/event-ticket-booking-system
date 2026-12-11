import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '../../src/api/client';
import type { Http } from '../../src/api/http';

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
});
