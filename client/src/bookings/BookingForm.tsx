import { useId, useState, type SubmitEvent } from 'react';
import { errorMessage } from '../api/http';
import type { Booking, TicketEvent } from '../api/types';
import { plural } from '../lib/format';
import { useServices } from '../services';
import { primaryButtonClass } from '../ui/styles';

interface BookingFormProps {
  event: TicketEvent;
  /** True once the event has started: booking is then refused. */
  closed: boolean;
  onBooked: (booking: Booking) => void;
}

/** Ticket count plus Book, sized to sit in a ticket's price stub. */
export function BookingForm({ event, closed, onBooked }: BookingFormProps) {
  const { api } = useServices();
  const inputId = useId();
  const [tickets, setTickets] = useState('1');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unavailable = closed || event.seatsAvailable === 0;
  const action = busy ? 'Booking…' : 'Book';

  async function submit(formEvent: SubmitEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const found = findProblem(tickets, event.seatsAvailable);
    if (found) {
      setProblem(found);
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      const booking = await api.bookEvent(event.id, Number(tickets));
      setTickets('1');
      onBooked(booking);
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
      className="mt-3 flex w-full flex-col items-center gap-2"
    >
      <div className="flex items-center gap-2">
        <label htmlFor={inputId} className="text-xs font-semibold uppercase text-ink-soft">
          Tickets
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          max={Math.max(event.seatsAvailable, 1)}
          step={1}
          value={tickets}
          disabled={unavailable}
          onChange={(changeEvent) => {
            setTickets(changeEvent.target.value);
          }}
          className="w-16 rounded-lg border border-ink/20 bg-white px-2 py-1 text-center text-ink focus:border-stamp focus:outline-none focus:ring-2 focus:ring-stamp/30 disabled:opacity-50"
        />
      </div>
      <button
        type="submit"
        // Starts with the visible word, then says which event, as each card has one.
        aria-label={`${action} ${event.name}`}
        disabled={unavailable || busy}
        className={`w-full px-4 text-sm disabled:cursor-not-allowed ${primaryButtonClass}`}
      >
        {action}
      </button>
      {closed && <p className="text-xs font-semibold text-ink-soft">Booking closed</p>}
      {problem && (
        <p role="alert" className="text-xs font-medium text-stamp-deep">
          {problem}
        </p>
      )}
    </form>
  );
}

function findProblem(tickets: string, seatsLeft: number): string | null {
  const count = /^\d+$/.test(tickets) ? Number(tickets) : 0;
  if (count < 1) {
    return 'Enter a whole number of tickets, 1 or more.';
  }
  if (count > seatsLeft) {
    return `Only ${plural(seatsLeft, 'seat')} left.`;
  }
  return null;
}
