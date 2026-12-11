import { Link, NavLink } from 'react-router';
import { useServices, useSession } from '../services';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-1.5 text-sm font-semibold hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-stamp ${
    isActive ? 'text-stamp-deep' : 'text-ink-soft'
  }`;

export function Header() {
  const { sessionStore } = useServices();
  const session = useSession();

  return (
    <header className="border-b border-dashed border-ink/20 bg-paper">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        <Link
          to="/"
          className="font-display text-2xl font-bold tracking-tight text-stamp focus-visible:outline-2 focus-visible:outline-stamp"
        >
          Stubline
        </Link>

        {session ? (
          <div className="flex flex-wrap items-center gap-2">
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My bookings
            </NavLink>
            {session.user.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass}>
                Manage events
              </NavLink>
            )}
            <span className="px-2 text-sm text-ink-soft">{session.user.name}</span>
            <button
              type="button"
              onClick={() => {
                sessionStore.clear();
              }}
              className="rounded-full px-3 py-1.5 text-sm font-semibold text-ink ring-1 ring-ink/20 hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-stamp"
            >
              Log out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <NavLink to="/login" className={navLinkClass}>
              Sign in
            </NavLink>
            <NavLink to="/register" className={navLinkClass}>
              Create account
            </NavLink>
          </div>
        )}
      </nav>
    </header>
  );
}
