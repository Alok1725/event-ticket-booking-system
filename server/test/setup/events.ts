/** A valid body for POST /api/events; spread and override fields per test. */
export function newEventBody() {
  return {
    code: 'ROCK-26',
    name: 'Rock Night',
    venue: 'Arena, Mumbai',
    category: 'concert',
    startsAt: '2030-06-01T19:30:00+05:30',
    pricePaise: 150000,
    seatsAvailable: 100,
  };
}
