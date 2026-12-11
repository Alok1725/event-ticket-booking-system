import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../api/http';
import { FILTER_KEYS, type Booking, type EventFilters, type TicketEvent } from '../api/types';
import { BookingForm } from '../bookings/BookingForm';
import { formatPrice, plural } from '../lib/format';
import { useServices } from '../services';
import { primaryButtonClass } from '../ui/styles';
import { EventCard } from './EventCard';
import { SearchForm } from './SearchForm';
import { PageTitle } from '../ui/PageTitle';

type View =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  /** `loadedAt` decides which events have started, as of this list. */
  | { status: 'ready'; events: TicketEvent[]; loadedAt: number };

/** `attempt` changes on every request, so "Try again" re-runs the same query. */
interface Query {
  filters: EventFilters | null;
  attempt: number;
}

function hasAnyFilter(filters: EventFilters): boolean {
  return FILTER_KEYS.some((key) => filters[key]?.trim());
}

export function EventsPage() {
  const { api } = useServices();
  const [query, setQuery] = useState<Query>({ filters: null, attempt: 0 });
  const [view, setView] = useState<View>({ status: 'loading' });
  const [confirmation, setConfirmation] = useState<string | null>(null);

  useEffect(() => {
    // Only the latest request may update the page: a slow, older response
    // arriving late would otherwise overwrite newer results.
    let latest = true;
    const request = query.filters ? api.searchEvents(query.filters) : api.listEvents();
    request.then(
      (events) => {
        if (latest) setView({ status: 'ready', events, loadedAt: Date.now() });
      },
      (error: unknown) => {
        if (latest) setView({ status: 'error', message: errorMessage(error) });
      },
    );
    return () => {
      latest = false;
    };
  }, [api, query]);

  function runQuery(filters: EventFilters | null) {
    setView({ status: 'loading' });
    setQuery((current) => ({ filters, attempt: current.attempt + 1 }));
  }

  function booked(event: TicketEvent, booking: Booking) {
    setConfirmation(
      `Booked ${plural(booking.tickets, 'ticket')} for ${event.name}. Total ${formatPrice(booking.totalPaise)}.`,
    );
    // Refresh quietly: the cards stay on screen while the seat counts update.
    setQuery((current) => ({ ...current, attempt: current.attempt + 1 }));
  }

  const searching = query.filters !== null;

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>Upcoming events</PageTitle>
        <h1 className="font-display text-4xl text-ink sm:text-5xl">Upcoming events</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Concerts, conferences, sports and theatre. Find something, then grab a ticket.
        </p>
      </div>

      <SearchForm
        onSearch={(filters) => {
          runQuery(hasAnyFilter(filters) ? filters : null);
        }}
      />

      {confirmation && (
        <p
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-pine/10 p-5 font-medium text-pine"
        >
          <span>{confirmation}</span>
          <Link to="/bookings" className="font-semibold underline underline-offset-2">
            See my bookings
          </Link>
        </p>
      )}

      <section aria-label={searching ? 'Search results' : 'All upcoming events'}>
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
                runQuery(query.filters);
              }}
              className={primaryButtonClass}
            >
              Try again
            </button>
          </div>
        )}

        {view.status === 'ready' && view.events.length === 0 && (
          <p className="rounded-2xl border-2 border-dashed border-ink/20 py-12 text-center text-ink-soft">
            {searching
              ? 'No events match your search. Try removing a filter.'
              : 'No upcoming events yet. Check back soon.'}
          </p>
        )}

        {view.status === 'ready' && view.events.length > 0 && (
          <ul className="grid gap-5 lg:grid-cols-2">
            {view.events.map((event) => (
              <li key={event.id}>
                <EventCard event={event}>
                  <BookingForm
                    event={event}
                    closed={Date.parse(event.startsAt) <= view.loadedAt}
                    onBooked={(booking) => {
                      booked(event, booking);
                    }}
                  />
                </EventCard>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
