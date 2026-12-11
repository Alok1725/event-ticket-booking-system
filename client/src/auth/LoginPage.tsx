import { useState, type SubmitEvent } from 'react';
import { ApiError } from '../api/http';
import { useServices } from '../services';

export const fieldClass =
  'mt-1 w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-ink shadow-sm focus:border-stamp focus:outline-none focus:ring-2 focus:ring-stamp/30';

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

export function LoginPage() {
  const { api, sessionStore } = useServices();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setProblem('Enter your email and password.');
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      // Saving the session is enough: the router reacts and moves on.
      sessionStore.set(await api.login({ email, password }));
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white/80 p-8 shadow-sm ring-1 ring-ink/10">
      <h1 className="font-display text-3xl text-ink">Sign in</h1>
      <p className="mt-1 text-ink-soft">Welcome back. Your next show is waiting.</p>

      <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-ink-soft">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-ink-soft">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
            className={fieldClass}
          />
        </div>

        {problem && (
          <p
            role="alert"
            className="rounded-lg bg-stamp/10 px-3 py-2 text-sm font-medium text-stamp-deep"
          >
            {problem}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-stamp px-6 py-2.5 font-semibold text-white shadow-sm hover:bg-stamp-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp disabled:cursor-wait disabled:opacity-70"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
