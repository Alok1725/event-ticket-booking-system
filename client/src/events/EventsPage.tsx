import { useEffect, useState } from 'react';
import { ApiError } from '../api/http';
import { FILTER_KEYS, type EventFilters, type TicketEvent } from '../api/types';
import { useServices } from '../services';
import { EventCard } from './EventCard';
import { SearchForm } from './SearchForm';

type View =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; events: TicketEvent[] };

/** `attempt` changes on every request, so "Try again" re-runs the same query. */
interface Query {
  filters: EventFilters | null;
  attempt: number;
}

function hasAnyFilter(filters: EventFilters): boolean {
  return FILTER_KEYS.some((key) => filters[key]?.trim());
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

export function EventsPage() {
  const { api } = useServices();
  const [query, setQuery] = useState<Query>({ filters: null, attempt: 0 });
  const [view, setView] = useState<View>({ status: 'loading' });

  useEffect(() => {
    // Only the latest request may update the page: a slow, older response
    // arriving late would otherwise overwrite newer results.
    let latest = true;
    const request = query.filters ? api.searchEvents(query.filters) : api.listEvents();
    request.then(
      (events) => {
        if (latest) setView({ status: 'ready', events });
      },
      (error: unknown) => {
        if (latest) setView({ status: 'error', message: messageOf(error) });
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

  const searching = query.filters !== null;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl text-ink sm:text-5xl">Upcoming events</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Concerts, conferences, sports and theatre. Find something, then grab a ticket.
        </p>
      </header>

      <SearchForm
        onSearch={(filters) => {
          runQuery(hasAnyFilter(filters) ? filters : null);
        }}
      />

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
              className="rounded-full bg-stamp px-5 py-2 font-semibold text-white hover:bg-stamp-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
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
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
