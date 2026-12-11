import { Link } from 'react-router';
import { useState, type SubmitEvent } from 'react';
import { errorMessage } from '../api/http';
import { useServices } from '../services';
import { fieldClass, formAlertClass, labelClass, primaryButtonClass } from '../ui/styles';
import { PageTitle } from '../ui/PageTitle';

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
      setProblem(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white/80 p-8 shadow-sm ring-1 ring-ink/10">
      <PageTitle>Sign in</PageTitle>
      <h1 className="font-display text-3xl text-ink">Sign in</h1>
      <p className="mt-1 text-ink-soft">Welcome back. Your next show is waiting.</p>

      <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="login-email" className={labelClass}>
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
          <label htmlFor="login-password" className={labelClass}>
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
          <p role="alert" className={formAlertClass}>
            {problem}
          </p>
        )}

        <button type="submit" disabled={busy} className={`w-full ${primaryButtonClass}`}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-soft">
        New here?{' '}
        <Link
          to="/register"
          className="font-semibold text-stamp-deep underline underline-offset-2 hover:text-stamp"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
