import { useId, type ReactNode } from 'react';
import type { TicketEvent } from '../api/types';
import { formatDateTime, formatPrice } from '../lib/format';

function seatsLabel(seats: number): string {
  if (seats === 0) {
    return 'Sold out';
  }
  return seats === 1 ? '1 seat left' : `${String(seats)} seats left`;
}

/** One event drawn as a ticket: details on the left, a perforated price stub on the right. */
export function EventCard({ event, children }: { event: TicketEvent; children?: ReactNode }) {
  const headingId = useId();
  const soldOut = event.seatsAvailable === 0;

  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col overflow-hidden rounded-2xl bg-white/80 shadow-sm ring-1 ring-ink/10 sm:flex-row"
    >
      <div className="flex-1 p-5">
        <p className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-ink-soft">
          <span className="rounded-full bg-paper-deep px-2.5 py-0.5 font-semibold text-ink">
            {event.category}
          </span>
          <span className="font-mono">{event.code}</span>
        </p>
        <h3 id={headingId} className="mt-3 font-display text-2xl leading-tight text-ink">
          {event.name}
        </h3>
        <dl className="mt-3 space-y-1 text-sm text-ink-soft">
          <div>
            <dt className="sr-only">When</dt>
            <dd>
              <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Where</dt>
            <dd>{event.venue}</dd>
          </div>
        </dl>
      </div>

      {/* The stub: a dashed "perforation" with punched notches at each end. */}
      <div className="relative flex flex-col items-center justify-center gap-1 border-t-2 border-dashed border-ink/20 bg-paper-deep/70 px-6 py-4 text-center sm:w-52 sm:border-t-0 sm:border-l-2">
        <span
          aria-hidden="true"
          className="absolute -top-3 -left-3 hidden h-6 w-6 rounded-full bg-paper sm:block"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full bg-paper sm:block"
        />
        <p className="font-display text-2xl font-bold text-stamp-deep">
          {formatPrice(event.pricePaise)}
        </p>
        <p
          className={`text-xs font-semibold uppercase tracking-wide ${soldOut ? 'text-stamp' : 'text-pine'}`}
        >
          {seatsLabel(event.seatsAvailable)}
        </p>
        {children}
      </div>
    </article>
  );
}
