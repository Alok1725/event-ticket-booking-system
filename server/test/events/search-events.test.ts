import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

// The test clock says it is 2030-01-01T00:00:00Z.
describe('GET /api/events/search', () => {
  let pool: pg.Pool;
  let user: TestUser;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
    user = await createUser(pool, 'user');
  });

  async function search(query: Record<string, string> = {}): Promise<string[]> {
    const response = await request(buildTestApp(pool))
      .get('/api/events/search')
      .query(query)
      .set('Authorization', user.bearer);
    expect(response.status).toBe(200);
    return response.body.events.map((event: { code: string }) => event.code);
  }

  it('with no filters, returns every upcoming event soonest first, like the list', async () => {
    await insertEvent(pool, { code: 'LATER', startsAt: '2030-03-01T10:00:00Z' });
    await insertEvent(pool, { code: 'PAST', startsAt: '2029-12-01T10:00:00Z' });
    await insertEvent(pool, { code: 'SOON', startsAt: '2030-01-05T10:00:00Z' });

    expect(await search()).toEqual(['SOON', 'LATER']);
  });

  it('responds 401 without a token', async () => {
    const response = await request(buildTestApp(pool)).get('/api/events/search');

    expect(response.status).toBe(401);
  });

  it('filters by part of the name, ignoring letter case', async () => {
    await insertEvent(pool, { code: 'ROCK', name: 'Rock Night', startsAt: '2030-02-01T10:00:00Z' });
    await insertEvent(pool, {
      code: 'JAZZ',
      name: 'Jazz Evening',
      startsAt: '2030-02-02T10:00:00Z',
    });
    await insertEvent(pool, {
      code: 'INDIE',
      name: 'Indie ROCK Fest',
      startsAt: '2030-02-03T10:00:00Z',
    });

    expect(await search({ name: 'rock' })).toEqual(['ROCK', 'INDIE']);
  });

  it.each([
    [
      '%',
      '100%',
      [
        ['PCT', '100% Rock'],
        ['WATTS', '1000 Watts'],
      ],
      ['PCT'],
    ],
    [
      '_',
      'k_F',
      [
        ['UNDER', 'Rock_Fest'],
        ['ROCKY', 'RockyFest'],
      ],
      ['UNDER'],
    ],
    [
      '\\',
      'C\\D',
      [
        ['SLASH', 'AC\\DC Tribute'],
        ['PLAIN', 'ACDC Tribute'],
      ],
      ['SLASH'],
    ],
  ])(
    'treats %s in the search text literally, not as a wildcard',
    async (_char, text, events, expected) => {
      let day = 1;
      for (const [code, name] of events as [string, string][]) {
        await insertEvent(pool, { code, name, startsAt: `2030-02-0${String(day++)}T10:00:00Z` });
      }

      expect(await search({ name: text })).toEqual(expected);
    },
  );

  it('filters by part of the venue, ignoring letter case and treating wildcards literally', async () => {
    await insertEvent(pool, {
      code: 'MUM',
      venue: 'NSCI Dome, Mumbai',
      startsAt: '2030-02-01T10:00:00Z',
    });
    await insertEvent(pool, {
      code: 'PUNE',
      venue: 'Blue Hall, Pune',
      startsAt: '2030-02-02T10:00:00Z',
    });
    await insertEvent(pool, {
      code: 'NAVI',
      venue: 'Navi MUMBAI Arena',
      startsAt: '2030-02-03T10:00:00Z',
    });

    expect(await search({ venue: 'mumbai' })).toEqual(['MUM', 'NAVI']);
    expect(await search({ venue: 'Dome_' })).toEqual([]);
  });

  it('filters by exact category', async () => {
    await insertEvent(pool, { code: 'GIG', category: 'concert', startsAt: '2030-02-01T10:00:00Z' });
    await insertEvent(pool, {
      code: 'MATCH',
      category: 'sports',
      startsAt: '2030-02-02T10:00:00Z',
    });
    await insertEvent(pool, {
      code: 'PLAY',
      category: 'theatre',
      startsAt: '2030-02-03T10:00:00Z',
    });

    expect(await search({ category: 'sports' })).toEqual(['MATCH']);
  });

  it('responds 400 VALIDATION_ERROR for a category that does not exist', async () => {
    const response = await request(buildTestApp(pool))
      .get('/api/events/search')
      .query({ category: 'opera' })
      .set('Authorization', user.bearer);

    expect(response.status).toBe(400);
    // "category: ..." means the value was rejected, not the parameter itself.
    expect(response.body.error.message).toMatch(/^category: /);
  });

  it('filters by start date range, including events exactly on either boundary', async () => {
    await insertEvent(pool, { code: 'FEB1', startsAt: '2030-02-01T10:00:00Z' });
    await insertEvent(pool, { code: 'FEB2', startsAt: '2030-02-02T10:00:00Z' });
    await insertEvent(pool, { code: 'FEB3', startsAt: '2030-02-03T10:00:00Z' });
    await insertEvent(pool, { code: 'FEB4', startsAt: '2030-02-04T10:00:00Z' });

    expect(await search({ from: '2030-02-02T10:00:00Z', to: '2030-02-03T15:30:00+05:30' })).toEqual(
      ['FEB2', 'FEB3'],
    );
    expect(await search({ from: '2030-02-03T10:00:00Z' })).toEqual(['FEB3', 'FEB4']);
    expect(await search({ to: '2030-02-01T10:00:00Z' })).toEqual(['FEB1']);
  });

  it('never returns events that have started, even when from is in the past', async () => {
    await insertEvent(pool, { code: 'PAST', startsAt: '2029-12-15T10:00:00Z' });
    await insertEvent(pool, { code: 'NEXT', startsAt: '2030-01-10T10:00:00Z' });

    expect(await search({ from: '2029-12-01T00:00:00Z' })).toEqual(['NEXT']);
  });

  it('filters by ticket price range in paise, including prices exactly on either boundary', async () => {
    await insertEvent(pool, { code: 'FREE', pricePaise: 0, startsAt: '2030-02-01T10:00:00Z' });
    await insertEvent(pool, { code: 'CHEAP', pricePaise: 50000, startsAt: '2030-02-02T10:00:00Z' });
    await insertEvent(pool, { code: 'MID', pricePaise: 100000, startsAt: '2030-02-03T10:00:00Z' });
    await insertEvent(pool, { code: 'DEAR', pricePaise: 250000, startsAt: '2030-02-04T10:00:00Z' });

    expect(await search({ minPrice: '50000', maxPrice: '100000' })).toEqual(['CHEAP', 'MID']);
    expect(await search({ minPrice: '100000' })).toEqual(['MID', 'DEAR']);
    expect(await search({ maxPrice: '0' })).toEqual(['FREE']);
  });

  it('combines filters with AND: an event must match every one given', async () => {
    const match = {
      name: 'Rock Night',
      venue: 'Arena, Pune',
      category: 'concert',
      pricePaise: 50000,
      startsAt: '2030-02-10T10:00:00Z',
    } as const;
    await insertEvent(pool, { ...match, code: 'MATCH' });
    // Each of these differs from MATCH in exactly one filtered field.
    await insertEvent(pool, { ...match, code: 'NAME', name: 'Jazz Night' });
    await insertEvent(pool, { ...match, code: 'VENUE', venue: 'Arena, Goa' });
    await insertEvent(pool, { ...match, code: 'CAT', category: 'theatre' });
    await insertEvent(pool, { ...match, code: 'PRICE', pricePaise: 90000 });
    await insertEvent(pool, { ...match, code: 'DATE', startsAt: '2030-03-10T10:00:00Z' });

    expect(
      await search({
        name: 'rock',
        venue: 'pune',
        category: 'concert',
        from: '2030-02-01T00:00:00Z',
        to: '2030-02-28T00:00:00Z',
        minPrice: '10000',
        maxPrice: '60000',
      }),
    ).toEqual(['MATCH']);
  });

  it.each([
    ['from', 'tomorrow'],
    ['from', '2030-02-01T10:00:00'], // no offset, so not an exact moment
    ['to', '2030-02-31T10:00:00Z'],
    ['minPrice', '-1'],
    ['minPrice', '1.5'],
    ['minPrice', 'abc'],
    ['minPrice', '1e5'],
    ['maxPrice', '-500'],
    ['maxPrice', '100000001'], // above the highest price an event can have
  ])('responds 400 VALIDATION_ERROR when %s is %j', async (param, value) => {
    const response = await request(buildTestApp(pool))
      .get('/api/events/search')
      .query({ [param]: value })
      .set('Authorization', user.bearer);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toMatch(new RegExp(`^${param}: `));
  });

  it.each([
    ['to', { from: '2030-02-02T00:00:00Z', to: '2030-02-01T23:59:59Z' }],
    // Same instant written in two offsets: 05:29:59+05:30 is 23:59:59Z, one second before from.
    ['to', { from: '2030-02-01T00:00:00Z', to: '2030-02-01T05:29:59+05:30' }],
    ['maxPrice', { minPrice: '50001', maxPrice: '50000' }],
  ])(
    'responds 400 VALIDATION_ERROR when the range ends before it starts (%s)',
    async (param, query) => {
      const response = await request(buildTestApp(pool))
        .get('/api/events/search')
        .query(query)
        .set('Authorization', user.bearer);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toMatch(new RegExp(`^${param}: `));
    },
  );

  it('accepts a range whose two ends are equal', async () => {
    await insertEvent(pool, { code: 'EXACT', pricePaise: 50000, startsAt: '2030-02-01T10:00:00Z' });

    expect(
      await search({
        from: '2030-02-01T10:00:00Z',
        to: '2030-02-01T15:30:00+05:30',
        minPrice: '50000',
        maxPrice: '50000',
      }),
    ).toEqual(['EXACT']);
  });

  it('treats blank parameters as not given, as an empty search form sends them', async () => {
    await insertEvent(pool, { code: 'ONE', startsAt: '2030-02-01T10:00:00Z' });
    await insertEvent(pool, { code: 'TWO', startsAt: '2030-02-02T10:00:00Z' });

    expect(
      await search({
        name: '',
        venue: '   ',
        category: '',
        from: '',
        to: ' ',
        minPrice: '',
        maxPrice: '',
      }),
    ).toEqual(['ONE', 'TWO']);
  });

  it('responds 400 VALIDATION_ERROR for an unknown parameter', async () => {
    const response = await request(buildTestApp(pool))
      .get('/api/events/search')
      .query({ city: 'Pune' })
      .set('Authorization', user.bearer);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain('city');
  });

  // If a GET /:id route were ever registered before /search, "search" would be
  // read as an event id and this would become 400 "id: must be a valid id".
  it('is answered by search, never read as an event id, for users and admins', async () => {
    const admin = await createUser(pool, 'admin');
    await insertEvent(pool, { code: 'ROUTE', startsAt: '2030-02-01T10:00:00Z' });

    for (const bearer of [user.bearer, admin.bearer]) {
      const response = await request(buildTestApp(pool))
        .get('/api/events/search')
        .query({ name: 'route' })
        .set('Authorization', bearer);

      expect(response.status).toBe(200);
      expect(response.body.events.map((event: { code: string }) => event.code)).toEqual(['ROUTE']);
    }
  });
});
