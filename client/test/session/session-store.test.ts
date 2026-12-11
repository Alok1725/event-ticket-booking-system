import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../../src/api/types';
import { createSessionStore, SESSION_KEY } from '../../src/session/session-store';

const session: Session = {
  token: 'abc.def.ghi',
  user: { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'user' },
};

describe('createSessionStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts logged out when nothing is saved', () => {
    expect(createSessionStore(localStorage).get()).toBeNull();
  });

  it('picks up a session saved by an earlier visit', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    expect(createSessionStore(localStorage).get()).toEqual(session);
  });

  it.each([
    ['not JSON', '{oops'],
    ['missing the token', JSON.stringify({ user: session.user })],
    ['an unknown role', JSON.stringify({ ...session, user: { ...session.user, role: 'root' } })],
    ['null', 'null'],
  ])('starts logged out when the saved value is %s', (_case, saved) => {
    localStorage.setItem(SESSION_KEY, saved);

    expect(createSessionStore(localStorage).get()).toBeNull();
  });

  it('saves a new session and tells subscribers', () => {
    const store = createSessionStore(localStorage);
    const listener = vi.fn();
    store.subscribe(listener);

    store.set(session);

    expect(store.get()).toEqual(session);
    expect(JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')).toEqual(session);
    expect(listener).toHaveBeenCalledOnce();
  });

  it('clears the session from memory and storage and tells subscribers', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    const store = createSessionStore(localStorage);
    const listener = vi.fn();
    store.subscribe(listener);

    store.clear();

    expect(store.get()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledOnce();
  });

  it('returns the same object until the session changes, as React requires', () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    const store = createSessionStore(localStorage);

    expect(store.get()).toBe(store.get());
  });

  it('stops calling a listener after it unsubscribes', () => {
    const store = createSessionStore(localStorage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    unsubscribe();
    store.set(session);

    expect(listener).not.toHaveBeenCalled();
  });
});
