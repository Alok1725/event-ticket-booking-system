import { useId, useState, type SubmitEvent } from 'react';
import { errorMessage } from '../api/http';
import type { TicketEvent } from '../api/types';
import { formatDateTime, formatPrice, plural } from '../lib/format';
import { useServices } from '../services';
import { fieldClass, formAlertClass, primaryButtonClass, secondaryButtonClass } from '../ui/styles';
import { EventForm } from './EventForm';

type Mode = 'idle' | 'edit' | 'seats' | 'delete';

interface AdminEventRowProps {
  event: TicketEvent;
  /** Called after a change, with the message to confirm it. */
  onChanged: (message: string) => void;
}

const smallButtonClass = `${secondaryButtonClass} px-4 py-1.5 text-sm`;

export function AdminEventRow({ event, onChanged }: AdminEventRowProps) {
  const { api } = useServices();
  const headingId = useId();
  const [mode, setMode] = useState<Mode>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function open(next: Mode) {
    setProblem(null);
    setMode(next);
  }

  async function remove() {
    setBusy(true);
    try {
      await api.deleteEvent(event.id);
      setMode('idle');
      onChanged(`Deleted ${event.name}.`);
    } catch (error) {
      setProblem(errorMessage(error));
      setMode('idle');
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      aria-labelledby={headingId}
      className="rounded-2xl bg-white/80 p-5 shadow-sm ring-1 ring-ink/10"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-ink-soft">
            <span className="font-mono">{event.code}</span>
            <span className="rounded-full bg-paper-deep px-2.5 py-0.5 font-semibold text-ink">
              {event.category}
            </span>
          </p>
          <h2 id={headingId} className="mt-1 font-display text-2xl text-ink">
            {event.name}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time> · {event.venue}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl font-bold text-stamp-deep">
            {formatPrice(event.pricePaise)}
          </p>
          <p className="text-xs font-semibold uppercase tracking-wide text-pine">
            {event.seatsAvailable === 0
              ? 'Sold out'
              : `${plural(event.seatsAvailable, 'seat')} left`}
          </p>
        </div>
      </div>

      {problem && (
        <p role="alert" className={`mt-3 ${formAlertClass}`}>
          {problem}
        </p>
      )}

      {mode === 'idle' && (
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ['edit', 'Edit'],
              ['seats', 'Add seats'],
              ['delete', 'Delete'],
            ] as const
          ).map(([next, text]) => (
            <button
              key={next}
              type="button"
              aria-describedby={headingId}
              onClick={() => {
                open(next);
              }}
              className={smallButtonClass}
            >
              {text}
            </button>
          ))}
        </div>
      )}

      {mode === 'edit' && (
        <div className="mt-4 rounded-xl bg-paper-deep/50 p-4">
          <EventForm
            mode="edit"
            event={event}
            onSave={async (details) => {
              await api.updateEvent(event.id, details);
              setMode('idle');
              onChanged(`Saved ${details.name}.`);
            }}
            onCancel={() => {
              setMode('idle');
            }}
          />
        </div>
      )}

      {mode === 'seats' && (
        <AddSeatsForm
          onAdd={async (seats) => {
            await api.addSeats(event.id, seats);
            setMode('idle');
            onChanged(`Added ${plural(seats, 'seat')} to ${event.name}.`);
          }}
          onCancel={() => {
            setMode('idle');
          }}
        />
      )}

      {mode === 'delete' && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-stamp/10 p-3">
          <p className="font-medium text-stamp-deep">Delete {event.name}? This cannot be undone.</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void remove()}
            className={primaryButtonClass}
          >
            {busy ? 'Deleting…' : 'Yes, delete'}
          </button>
          <button
            type="button"
            // The safe choice gets focus, so a stray Enter keeps the event.
            autoFocus
            disabled={busy}
            onClick={() => {
              setMode('idle');
            }}
            className={secondaryButtonClass}
          >
            Keep event
          </button>
        </div>
      )}
    </article>
  );
}

function AddSeatsForm({
  onAdd,
  onCancel,
}: {
  onAdd: (seats: number) => Promise<void>;
  onCancel: () => void;
}) {
  const inputId = useId();
  const [seats, setSeats] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(formEvent: SubmitEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const count = /^\d+$/.test(seats.trim()) ? Number(seats) : 0;
    if (count < 1) {
      setProblem('Enter a whole number of seats, 1 or more.');
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      await onAdd(count);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(formEvent) => void submit(formEvent)}
      noValidate
      className="mt-4 flex flex-wrap items-end gap-3 rounded-xl bg-paper-deep/50 p-4"
    >
      <div>
        <label htmlFor={inputId} className="block text-sm font-medium text-ink-soft">
          Seats to add
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          // Focus the box straight away: opening this form means "type a number".
          autoFocus
          value={seats}
          onChange={(changeEvent) => {
            setSeats(changeEvent.target.value);
          }}
          className={`${fieldClass} w-32`}
        />
      </div>
      <button type="submit" disabled={busy} className={primaryButtonClass}>
        {busy ? 'Adding…' : 'Add'}
      </button>
      <button type="button" onClick={onCancel} className={secondaryButtonClass}>
        Cancel
      </button>
      {problem && (
        <p role="alert" className={`w-full ${formAlertClass}`}>
          {problem}
        </p>
      )}
    </form>
  );
}
