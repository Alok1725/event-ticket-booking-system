import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../api/http';
import type { Booking, ListedBooking } from '../api/types';
import { formatDateTime, formatPrice, plural } from '../lib/format';
import { useServices } from '../services';
import { primaryButtonClass, secondaryButtonClass } from '../ui/styles';
import { PageTitle } from '../ui/PageTitle';

type View =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; bookings: ListedBooking[] };

export function MyBookingsPage() {
  const { api } = useServices();
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<View>({ status: 'loading' });
  const [notice, setNotice] = useState<string | null>(null);

  // One request at a time: "Try again" only appears once the last one failed,
  // so no response can arrive out of order.
  useEffect(() => {
    api.myBookings().then(
      (bookings) => {
        setView({ status: 'ready', bookings });
      },
      (error: unknown) => {
        setView({ status: 'error', message: errorMessage(error) });
      },
    );
  }, [api, attempt]);

  function cancelled(bookings: ListedBooking[], target: ListedBooking, updated: Booking) {
    setView({
      status: 'ready',
      bookings: bookings.map((booking) =>
        booking.id === target.id ? { ...booking, ...updated, canCancel: false } : booking,
      ),
    });
    setNotice(`Your booking for ${target.event.name} is cancelled.`);
  }

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>My bookings</PageTitle>
        <h1 className="font-display text-4xl text-ink sm:text-5xl">My bookings</h1>
        <p className="mt-2 text-ink-soft">Every ticket you have booked, newest first.</p>
      </div>

      {notice && (
        <p role="status" className="rounded-2xl bg-pine/10 p-5 font-medium text-pine">
          {notice}
        </p>
      )}

      {view.status === 'loading' && (
        <p role="status" className="py-12 text-center text-ink-soft">
          Loading your bookings…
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

      {view.status === 'ready' && view.bookings.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-ink/20 py-12 text-center text-ink-soft">
          <p>You haven't booked anything yet.</p>
          <Link to="/" className={`mt-4 inline-block ${primaryButtonClass}`}>
            Browse events
          </Link>
        </div>
      )}

      {view.status === 'ready' && view.bookings.length > 0 && (
        <ul className="space-y-4">
          {view.bookings.map((booking) => (
            <li key={booking.id}>
              <BookingRow
                booking={booking}
                onCancelled={(updated) => {
                  cancelled(view.bookings, booking, updated);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BookingRow({
  booking,
  onCancelled,
}: {
  booking: ListedBooking;
  onCancelled: (updated: Booking) => void;
}) {
  const { api } = useServices();
  const headingId = useId();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isCancelled = booking.status === 'cancelled';

  async function cancel() {
    setBusy(true);
    setProblem(null);
    try {
      onCancelled(await api.cancelBooking(booking.id));
    } catch (error) {
      setProblem(errorMessage(error));
      setBusy(false);
      setAsking(false);
    }
  }

  return (
    <article
      aria-labelledby={headingId}
      className={`rounded-2xl bg-white/80 p-5 shadow-sm ring-1 ring-ink/10 ${isCancelled ? 'opacity-75' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-ink-soft">
            {booking.event.code}
          </p>
          <h2 id={headingId} className="mt-1 font-display text-2xl text-ink">
            {booking.event.name}
          </h2>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
            isCancelled ? 'bg-ink/10 text-ink-soft' : 'bg-pine/10 text-pine'
          }`}
        >
          {isCancelled ? 'Cancelled' : 'Confirmed'}
        </span>
      </div>

      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm text-ink-soft sm:grid-cols-2">
        <div>
          <dt className="sr-only">When</dt>
          <dd>
            <time dateTime={booking.event.startsAt}>{formatDateTime(booking.event.startsAt)}</time>
          </dd>
        </div>
        <div>
          <dt className="sr-only">Where</dt>
          <dd>{booking.event.venue}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Tickets</dt>
          <dd className="font-semibold text-ink">{plural(booking.tickets, 'ticket')}</dd>
          <dt className="sr-only">Total</dt>
          <dd className="font-semibold text-stamp-deep">{formatPrice(booking.totalPaise)}</dd>
        </div>
        <div>
          <dt className="sr-only">Booked</dt>
          <dd>
            Booked <time dateTime={booking.bookedAt}>{formatDateTime(booking.bookedAt)}</time>
          </dd>
        </div>
      </dl>

      {!isCancelled && !booking.canCancel && (
        <p className="mt-3 text-sm text-ink-soft">
          This event has started, so the booking can no longer be cancelled.
        </p>
      )}

      {problem && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-stamp/10 px-3 py-2 text-sm font-medium text-stamp-deep"
        >
          {problem}
        </p>
      )}

      {booking.canCancel && !asking && (
        <button
          type="button"
          aria-describedby={headingId}
          onClick={() => {
            setAsking(true);
          }}
          className={`mt-4 ${secondaryButtonClass}`}
        >
          Cancel booking
        </button>
      )}

      {booking.canCancel && asking && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-paper-deep/70 p-3">
          <p className="font-medium text-ink">
            Cancel{' '}
            {booking.tickets === 1 ? 'this ticket' : `these ${plural(booking.tickets, 'ticket')}`}?
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void cancel()}
            className={`${primaryButtonClass} disabled:cursor-wait`}
          >
            {busy ? 'Cancelling…' : 'Yes, cancel'}
          </button>
          <button
            type="button"
            // The safe choice gets focus, so a stray Enter keeps the booking.
            autoFocus
            disabled={busy}
            onClick={() => {
              setAsking(false);
            }}
            className={secondaryButtonClass}
          >
            Keep booking
          </button>
        </div>
      )}
    </article>
  );
}
