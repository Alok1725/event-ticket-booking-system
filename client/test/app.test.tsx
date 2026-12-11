import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Session } from '../src/api/types';
import { App } from '../src/App';
import { fakeApi, renderWithServices } from './render';

const asha: Session = {
  token: 'abc.def.ghi',
  user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
};

const ravi: Session = {
  token: 'jkl.mno.pqr',
  user: { id: 'u2', name: 'Ravi Admin', email: 'ravi@example.com', role: 'admin' },
};

/** An API whose event list works, so the events page can render. */
function apiWithEvents(overrides = {}) {
  return fakeApi({ listEvents: vi.fn(() => Promise.resolve([])), ...overrides });
}

describe('App routing', () => {
  it('sends a logged-out visitor from the events page to sign in', () => {
    renderWithServices(<App />, { route: '/' });

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows a signed-in user the events page, with their name and Log out in the header', async () => {
    renderWithServices(<App />, { route: '/', session: asha, api: apiWithEvents() });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Upcoming events' }),
    ).toBeInTheDocument();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Asha Rao')).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it.each(['/login', '/register'])(
    'sends a signed-in user away from %s to the events page',
    async (route) => {
      renderWithServices(<App />, { route, session: asha, api: apiWithEvents() });

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Upcoming events' }),
      ).toBeInTheDocument();
    },
  );

  it('lands on the events page after signing in', async () => {
    renderWithServices(<App />, {
      route: '/',
      api: apiWithEvents({ login: vi.fn(() => Promise.resolve(asha)) }),
    });

    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Upcoming events' }),
    ).toBeInTheDocument();
  });

  it('lands on the events page after creating an account', async () => {
    renderWithServices(<App />, {
      route: '/register',
      api: apiWithEvents({ register: vi.fn(() => Promise.resolve(asha)) }),
    });

    await userEvent.type(screen.getByLabelText('Name'), 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Upcoming events' }),
    ).toBeInTheDocument();
  });

  it('logs out: clears the session and returns to sign in', async () => {
    const { sessionStore } = renderWithServices(<App />, {
      route: '/',
      session: asha,
      api: apiWithEvents(),
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(sessionStore.get()).toBeNull();
  });

  it('returns to sign in when the session ends elsewhere, e.g. after a 401', async () => {
    const { sessionStore } = renderWithServices(<App />, {
      route: '/',
      session: asha,
      api: apiWithEvents(),
    });
    await screen.findByRole('heading', { level: 1, name: 'Upcoming events' });

    act(() => {
      sessionStore.clear();
    });

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  it('links sign in and create account to each other', async () => {
    renderWithServices(<App />, { route: '/login' });

    await userEvent.click(screen.getByRole('link', { name: 'Create an account' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Create an account' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Sign in instead' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows Sign in and Create account links in the header when logged out', () => {
    renderWithServices(<App />, { route: '/login' });

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(within(header).getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(within(header).queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });

  it('shows Page not found, with a way back, for an unknown address', () => {
    renderWithServices(<App />, { route: '/no/such/page', session: asha });

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to events' })).toHaveAttribute('href', '/');
  });

  it('starts with a skip link that jumps to the main content', () => {
    renderWithServices(<App />, { route: '/login' });

    const skip = screen.getAllByRole('link')[0];
    expect(skip).toHaveTextContent('Skip to main content');
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('links signed-in users to My bookings from the header', async () => {
    renderWithServices(<App />, {
      route: '/',
      session: asha,
      api: apiWithEvents({ myBookings: vi.fn(() => Promise.resolve([])) }),
    });

    await userEvent.click(
      within(screen.getByRole('banner')).getByRole('link', { name: 'My bookings' }),
    );

    expect(screen.getByRole('heading', { level: 1, name: 'My bookings' })).toBeInTheDocument();
  });

  it('sends a logged-out visitor from My bookings to sign in', () => {
    renderWithServices(<App />, { route: '/bookings' });

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  describe('admin area', () => {
    it('links admins to Manage events from the header', async () => {
      renderWithServices(<App />, { route: '/', session: ravi, api: apiWithEvents() });

      await userEvent.click(
        within(screen.getByRole('banner')).getByRole('link', { name: 'Manage events' }),
      );

      expect(screen.getByRole('heading', { level: 1, name: 'Manage events' })).toBeInTheDocument();
    });

    it('hides the Manage events link from other users', async () => {
      renderWithServices(<App />, { route: '/', session: asha, api: apiWithEvents() });

      await screen.findByRole('heading', { level: 1, name: 'Upcoming events' });
      expect(
        within(screen.getByRole('banner')).queryByRole('link', { name: 'Manage events' }),
      ).not.toBeInTheDocument();
    });

    it('sends a non-admin who opens /admin to the events page', async () => {
      renderWithServices(<App />, { route: '/admin', session: asha, api: apiWithEvents() });

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Upcoming events' }),
      ).toBeInTheDocument();
    });

    it('sends a logged-out visitor who opens /admin to sign in', () => {
      renderWithServices(<App />, { route: '/admin' });

      expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    });
  });

  describe('page titles and focus', () => {
    it.each([
      ['/login', null, 'Sign in · Stubline'],
      ['/register', null, 'Create an account · Stubline'],
      ['/', asha, 'Upcoming events · Stubline'],
      ['/bookings', asha, 'My bookings · Stubline'],
      ['/admin', ravi, 'Manage events · Stubline'],
      ['/no/such/page', asha, 'Page not found · Stubline'],
    ])('names %s in the browser tab', async (route, session, title) => {
      renderWithServices(<App />, {
        route,
        session,
        api: apiWithEvents({ myBookings: vi.fn(() => Promise.resolve([])) }),
      });

      await waitFor(() => {
        expect(document.title).toBe(title);
      });
    });

    it('leaves focus alone on the first page load', () => {
      renderWithServices(<App />, { route: '/login' });

      expect(screen.getByRole('main')).not.toHaveFocus();
    });

    it('moves focus to the main content after navigating', async () => {
      renderWithServices(<App />, {
        route: '/',
        session: asha,
        api: apiWithEvents({ myBookings: vi.fn(() => Promise.resolve([])) }),
      });

      await userEvent.click(
        within(screen.getByRole('banner')).getByRole('link', { name: 'My bookings' }),
      );

      expect(screen.getByRole('main')).toHaveFocus();
    });
  });
});
