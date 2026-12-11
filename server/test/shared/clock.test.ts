import { describe, expect, it } from 'vitest';
import { systemClock } from '../../src/shared/clock.js';

describe('systemClock', () => {
  it('reports the real current time', () => {
    const before = Date.now();
    const now = systemClock.now().getTime();
    const after = Date.now();

    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(after);
  });
});
