import { Link } from 'react-router';
import { useState, type SubmitEvent } from 'react';
import { errorMessage } from '../api/http';
import { useServices } from '../services';
import { fieldClass, formAlertClass, labelClass, primaryButtonClass } from '../ui/styles';
import { PageTitle } from '../ui/PageTitle';

const MIN_PASSWORD_LENGTH = 8;

export function RegisterPage() {
  const { api, sessionStore } = useServices();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const bind = (key: keyof typeof values) => ({
    id: `register-${key}`,
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
    },
  });

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // The server checks the same rules; checking here saves a round trip.
    if (!values.name.trim() || !values.email.trim() || !values.password) {
      setProblem('Fill in your name, email and password.');
      return;
    }
    if (values.password.length < MIN_PASSWORD_LENGTH) {
      setProblem(`Password must be at least ${String(MIN_PASSWORD_LENGTH)} characters.`);
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      // Saving the session is enough: the router reacts and moves on.
      sessionStore.set(await api.register(values));
    } catch (error) {
      setProblem(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white/80 p-8 shadow-sm ring-1 ring-ink/10">
      <PageTitle>Create an account</PageTitle>
      <h1 className="font-display text-3xl text-ink">Create an account</h1>
      <p className="mt-1 text-ink-soft">One account for every event you book.</p>

      <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="register-name" className={labelClass}>
            Name
          </label>
          <input type="text" autoComplete="name" className={fieldClass} {...bind('name')} />
        </div>
        <div>
          <label htmlFor="register-email" className={labelClass}>
            Email
          </label>
          <input type="email" autoComplete="email" className={fieldClass} {...bind('email')} />
        </div>
        <div>
          <label htmlFor="register-password" className={labelClass}>
            Password
          </label>
          <input
            type="password"
            autoComplete="new-password"
            aria-describedby="register-password-hint"
            className={fieldClass}
            {...bind('password')}
          />
          <p id="register-password-hint" className="mt-1 text-xs text-ink-soft">
            At least {MIN_PASSWORD_LENGTH} characters.
          </p>
        </div>

        {problem && (
          <p role="alert" className={formAlertClass}>
            {problem}
          </p>
        )}

        <button type="submit" disabled={busy} className={`w-full ${primaryButtonClass}`}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-soft">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-stamp-deep underline underline-offset-2 hover:text-stamp"
        >
          Sign in instead
        </Link>
      </p>
    </div>
  );
}
