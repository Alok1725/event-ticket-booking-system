import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Header } from './Header';

export function Layout() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const shownPath = useRef(pathname);

  // After a route change, start keyboard and screen-reader users on the new
  // page, not on a link that is gone. Comparing paths (rather than skipping
  // the first run) keeps the first load alone even when StrictMode re-runs effects.
  useEffect(() => {
    if (shownPath.current !== pathname) {
      shownPath.current = pathname;
      mainRef.current?.focus();
    }
  }, [pathname]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to main content
      </a>
      <Header />
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto max-w-5xl px-4 py-8 focus:outline-none"
      >
        <Outlet />
      </main>
    </>
  );
}
