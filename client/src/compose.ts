import type { Services } from './services';

/** Composition root: the one place that wires real implementations together. */
export function createServices(_storage: Storage, _fetchFn?: typeof fetch): Services {
  throw new Error('not implemented');
}
