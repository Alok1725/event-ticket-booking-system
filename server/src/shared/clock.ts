/**
 * The source of "now" for business rules. Injected rather than calling
 * new Date() directly, so tests can put the app at any moment in time
 * (e.g. just after an event starts) without waiting.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};
