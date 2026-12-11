import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ApiClient } from './api/client';
import type { Session } from './api/types';
import type { SessionStore } from './session/session-store';

/** What the app needs from outside; tests provide fakes. */
export interface Services {
  api: ApiClient;
  sessionStore: SessionStore;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) {
    throw new Error('useServices must be used inside <ServicesContext.Provider>');
  }
  return services;
}

/** The current session; re-renders the caller whenever it changes. */
export function useSession(): Session | null {
  const { sessionStore } = useServices();
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.get);
}
