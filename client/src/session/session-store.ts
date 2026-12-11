import type { Session } from '../api/types';

export interface SessionStore {
  /** The current session; the same object until it changes. */
  get(): Session | null;
  set(session: Session): void;
  clear(): void;
  /** Calls `listener` after every change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

export const SESSION_KEY = 'stubline.session';

export function createSessionStore(_storage: Storage): SessionStore {
  throw new Error('not implemented');
}
