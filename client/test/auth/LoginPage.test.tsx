import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/http';
import type { Session } from '../../src/api/types';
import { LoginPage } from '../../src/auth/LoginPage';
import { fakeApi, renderWithServices } from '../render';

const session: Session = {
  token: 'abc.def.ghi',
  user: { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'user' },
};

async function fillAndSubmit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText('Email'), email);
  if (password) await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('LoginPage', () => {
  it('has a heading and labelled fields with the right autocomplete hints', () => {
    renderWithServices(<LoginPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('signs in and saves the session', async () => {
    const login = vi.fn(() => Promise.resolve(session));
    const { sessionStore } = renderWithServices(<LoginPage />, { api: fakeApi({ login }) });

    await fillAndSubmit('asha@example.com', 'secret-pass');

    expect(login).toHaveBeenCalledWith({ email: 'asha@example.com', password: 'secret-pass' });
    expect(sessionStore.get()).toEqual(session);
  });

  it('shows that it is busy and blocks a second submit while signing in', async () => {
    const login = vi.fn(() => new Promise<Session>(() => undefined));
    renderWithServices(<LoginPage />, { api: fakeApi({ login }) });

    await fillAndSubmit('asha@example.com', 'secret-pass');

    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
  });

  it("shows the API's message when the email or password is wrong", async () => {
    const login = vi.fn(() =>
      Promise.reject(new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect')),
    );
    const { sessionStore } = renderWithServices(<LoginPage />, { api: fakeApi({ login }) });

    await fillAndSubmit('asha@example.com', 'wrong-pass');

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(sessionStore.get()).toBeNull();
  });

  it('asks for both fields before calling the API', async () => {
    const login = vi.fn();
    renderWithServices(<LoginPage />, { api: fakeApi({ login }) });

    await fillAndSubmit('asha@example.com', '');

    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email and password.');
    expect(login).not.toHaveBeenCalled();
  });
});
