import type { Clock } from '../../src/shared/clock.js';

/** A clock that stands still until a test moves it. */
export class TestClock implements Clock {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current);
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }
}

/** Default "now" for tests: well before the events that newEventBody() creates. */
export const TEST_NOW = '2030-01-01T00:00:00Z';
