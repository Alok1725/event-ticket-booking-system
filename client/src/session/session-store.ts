import type { Session } from '../api/types';

// Function properties, not methods: they never use `this`, so they are safe
// to pass around on their own (as useSyncExternalStore does).
export interface SessionStore {
  /** The current session; the same object until it changes. */
  get: () => Session | null;
  set: (session: Session) => void;
  clear: () => void;
  /** Calls `listener` after every change; returns the unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
}

export const SESSION_KEY = 'stubline.session';

export function createSessionStore(storage: Storage): SessionStore {
  let current = readSaved(storage);
  const listeners = new Set<() => void>();
  const changeTo = (session: Session | null) => {
    current = session;
    listeners.forEach((listener) => {
      listener();
    });
  };

  return {
    get: () => current,
    set(session) {
      storage.setItem(SESSION_KEY, JSON.stringify(session));
      changeTo(session);
    },
    clear() {
      storage.removeItem(SESSION_KEY);
      changeTo(null);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Anything unreadable counts as logged out; the user just signs in again. */
function readSaved(storage: Storage): Session | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(SESSION_KEY) ?? 'null');
    return isSession(value) ? value : null;
  } catch {
    return null;
  }
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { token, user } = value as Partial<Record<keyof Session, unknown>>;
  if (typeof token !== 'string' || typeof user !== 'object' || user === null) {
    return false;
  }
  const { id, name, email, role } = user as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    typeof name === 'string' &&
    typeof email === 'string' &&
    (role === 'user' || role === 'admin')
  );
}
