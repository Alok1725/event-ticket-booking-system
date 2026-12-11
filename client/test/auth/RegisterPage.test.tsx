import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/http';
import type { Session } from '../../src/api/types';
import { RegisterPage } from '../../src/auth/RegisterPage';
import { fakeApi, renderWithServices } from '../render';

const session: Session = {
  token: 'abc.def.ghi',
  user: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
};

async function fillAndSubmit(values: { name?: string; email?: string; password?: string }) {
  if (values.name) await userEvent.type(screen.getByLabelText('Name'), values.name);
  if (values.email) await userEvent.type(screen.getByLabelText('Email'), values.email);
  if (values.password) await userEvent.type(screen.getByLabelText('Password'), values.password);
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('RegisterPage', () => {
  it('has a heading and labelled fields, with the password rule announced as a hint', () => {
    renderWithServices(<RegisterPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Create an account' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('autocomplete', 'name');
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('autocomplete', 'new-password');
    expect(password).toHaveAccessibleDescription('At least 8 characters.');
  });

  it('creates the account and saves the session', async () => {
    const register = vi.fn(() => Promise.resolve(session));
    const { sessionStore } = renderWithServices(<RegisterPage />, { api: fakeApi({ register }) });

    await fillAndSubmit({ name: 'Asha Rao', email: 'asha@example.com', password: 'secret-pass' });

    expect(register).toHaveBeenCalledWith({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'secret-pass',
    });
    expect(sessionStore.get()).toEqual(session);
  });

  it('shows that it is busy while creating the account', async () => {
    const register = vi.fn(() => new Promise<Session>(() => undefined));
    renderWithServices(<RegisterPage />, { api: fakeApi({ register }) });

    await fillAndSubmit({ name: 'Asha Rao', email: 'asha@example.com', password: 'secret-pass' });

    expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled();
  });

  it.each([
    [
      'a field is empty',
      { email: 'asha@example.com', password: 'secret-pass' },
      'Fill in your name, email and password.',
    ],
    [
      'the password is too short',
      { name: 'Asha Rao', email: 'asha@example.com', password: 'short' },
      'Password must be at least 8 characters.',
    ],
  ])('explains, without calling the API, when %s', async (_case, values, message) => {
    const register = vi.fn();
    renderWithServices(<RegisterPage />, { api: fakeApi({ register }) });

    await fillAndSubmit(values);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(register).not.toHaveBeenCalled();
  });

  it("shows the API's message when the email is already registered", async () => {
    const register = vi.fn(() =>
      Promise.reject(new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists')),
    );
    const { sessionStore } = renderWithServices(<RegisterPage />, { api: fakeApi({ register }) });

    await fillAndSubmit({ name: 'Asha Rao', email: 'asha@example.com', password: 'secret-pass' });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
    expect(sessionStore.get()).toBeNull();
  });
});
