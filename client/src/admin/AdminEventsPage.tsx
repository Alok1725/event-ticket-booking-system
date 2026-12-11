import { useEffect, useId, useState } from 'react';
import { errorMessage } from '../api/http';
import type { TicketEvent } from '../api/types';
import { useServices } from '../services';
import { primaryButtonClass } from '../ui/styles';
import { AdminEventRow } from './AdminEventRow';
import { EventForm } from './EventForm';
import { PageTitle } from '../ui/PageTitle';

type View =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; events: TicketEvent[] };

export function AdminEventsPage() {
  const { api } = useServices();
  const newEventHeadingId = useId();
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<View>({ status: 'loading' });
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    // Quick changes can overlap reloads; only the latest may update the list.
    let latest = true;
    api.listEvents().then(
      (events) => {
        if (latest) setView({ status: 'ready', events });
      },
      (error: unknown) => {
        if (latest) setView({ status: 'error', message: errorMessage(error) });
      },
    );
    return () => {
      latest = false;
    };
  }, [api, attempt]);

  /** After a change: confirm it, and reload quietly so the list stays on screen. */
  function changed(message: string) {
    setNotice(message);
    setAttempt((current) => current + 1);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle>Manage events</PageTitle>
          <h1 className="font-display text-4xl text-ink sm:text-5xl">Manage events</h1>
          <p className="mt-2 text-ink-soft">Create, edit and remove upcoming events.</p>
        </div>
        {!creating && (
          <button
            type="button"
            onClick={() => {
              setCreating(true);
            }}
            className={primaryButtonClass}
          >
            New event
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="rounded-2xl bg-pine/10 p-5 font-medium text-pine">
          {notice}
        </p>
      )}

      {creating && (
        <section
          aria-labelledby={newEventHeadingId}
          className="rounded-2xl bg-white/80 p-6 shadow-sm ring-1 ring-ink/10"
        >
          <h2 id={newEventHeadingId} className="mb-4 font-display text-2xl text-ink">
            New event
          </h2>
          <EventForm
            mode="create"
            onSave={async (input) => {
              await api.createEvent(input);
              setCreating(false);
              changed(`Created ${input.name}.`);
            }}
            onCancel={() => {
              setCreating(false);
            }}
          />
        </section>
      )}

      {view.status === 'loading' && (
        <p role="status" className="py-12 text-center text-ink-soft">
          Loading events…
        </p>
      )}

      {view.status === 'error' && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stamp/10 p-5 text-stamp-deep"
        >
          <p className="font-medium">{view.message}</p>
          <button
            type="button"
            onClick={() => {
              setView({ status: 'loading' });
              setAttempt((current) => current + 1);
            }}
            className={primaryButtonClass}
          >
            Try again
          </button>
        </div>
      )}

      {view.status === 'ready' && view.events.length === 0 && (
        <p className="rounded-2xl border-2 border-dashed border-ink/20 py-12 text-center text-ink-soft">
          No upcoming events. Create one to get started.
        </p>
      )}

      {view.status === 'ready' && view.events.length > 0 && (
        <ul className="space-y-4">
          {view.events.map((event) => (
            <li key={event.id}>
              <AdminEventRow event={event} onChanged={changed} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
