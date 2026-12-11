import { useId, useState, type SubmitEvent } from 'react';
import { errorMessage } from '../api/http';
import {
  CATEGORIES,
  MAX_PRICE_PAISE,
  MAX_SEATS,
  type EventDetails,
  type NewEvent,
  type TicketEvent,
} from '../api/types';
import { formatPrice } from '../lib/format';
import { fromLocalInput, paiseToRupees, rupeesToPaise, toLocalInput } from '../lib/form-values';
import {
  fieldClass,
  formAlertClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../ui/styles';

export type EventFormProps =
  | { mode: 'create'; onSave: (input: NewEvent) => Promise<void>; onCancel: () => void }
  | {
      mode: 'edit';
      event: TicketEvent;
      onSave: (details: EventDetails) => Promise<void>;
      onCancel: () => void;
    };

interface FormValues {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: string;
  seats: string;
}

const EMPTY: FormValues = {
  code: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  price: '',
  seats: '',
};

function valuesOf(event: TicketEvent): FormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInput(event.startsAt),
    price: paiseToRupees(event.pricePaise),
    seats: '',
  };
}

type Checked = { problem: string } | { details: EventDetails; seats: number };

/**
 * The server's rules, checked first so the admin gets a plain message.
 * `original` is the event being edited: it may keep its start time even
 * after starting, as the API allows.
 */
function check(values: FormValues, original: TicketEvent | null): Checked {
  const code = values.code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) {
    return { problem: 'Code must be 3-20 letters, digits or hyphens.' };
  }
  const name = values.name.trim();
  if (!name) return { problem: 'Enter the event name.' };
  const venue = values.venue.trim();
  if (!venue) return { problem: 'Enter the venue.' };
  const category = CATEGORIES.find((known) => known === values.category);
  if (!category) return { problem: 'Choose a category.' };

  const keepsStart = original !== null && values.startsAt === toLocalInput(original.startsAt);
  const startsAt = keepsStart ? original.startsAt : fromLocalInput(values.startsAt);
  if (!startsAt) return { problem: 'Enter when the event starts.' };
  if (!keepsStart && Date.parse(startsAt) <= Date.now()) {
    return { problem: 'The event must start in the future.' };
  }

  const pricePaise = rupeesToPaise(values.price);
  if (pricePaise === null) {
    return { problem: 'Enter the price in rupees, like 1499 or 1499.50.' };
  }
  if (pricePaise > MAX_PRICE_PAISE) {
    return { problem: `The price can be at most ${formatPrice(MAX_PRICE_PAISE)}.` };
  }

  const seats = /^\d+$/.test(values.seats.trim()) ? Number(values.seats) : 0;
  if (original === null && (seats < 1 || seats > MAX_SEATS)) {
    return { problem: `Seats must be a whole number from 1 to ${String(MAX_SEATS)}.` };
  }

  return { details: { code, name, venue, category, startsAt, pricePaise }, seats };
}

export function EventForm(props: EventFormProps) {
  const original = props.mode === 'edit' ? props.event : null;
  const id = useId();
  const [values, setValues] = useState<FormValues>(original ? valuesOf(original) : EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const bind = (key: keyof FormValues) => ({
    id: `${id}-${key}`,
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
    },
  });

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const checked = check(values, original);
    if ('problem' in checked) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    setBusy(true);
    try {
      if (props.mode === 'create') {
        await props.onSave({ ...checked.details, seatsAvailable: checked.seats });
      } else {
        await props.onSave(checked.details);
      }
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const creating = props.mode === 'create';
  const label = (key: keyof FormValues, text: string) => (
    <label htmlFor={`${id}-${key}`} className={labelClass}>
      {text}
    </label>
  );

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          {label('code', 'Code')}
          <input
            type="text"
            autoComplete="off"
            maxLength={20}
            aria-describedby={`${id}-code-hint`}
            className={`${fieldClass} font-mono uppercase`}
            {...bind('code')}
          />
          <p id={`${id}-code-hint`} className="mt-1 text-xs text-ink-soft">
            3-20 letters, digits or hyphens, e.g. ROCK-26.
          </p>
        </div>
        <div>
          {label('name', 'Name')}
          <input type="text" maxLength={200} className={fieldClass} {...bind('name')} />
        </div>
        <div>
          {label('venue', 'Venue')}
          <input type="text" maxLength={200} className={fieldClass} {...bind('venue')} />
        </div>
        <div>
          {label('category', 'Category')}
          <select className={`${fieldClass} capitalize`} {...bind('category')}>
            <option value="">Choose a category</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div>
          {label('startsAt', 'Starts at')}
          <input type="datetime-local" className={fieldClass} {...bind('startsAt')} />
        </div>
        <div>
          {label('price', 'Price (₹)')}
          <input type="text" inputMode="decimal" className={fieldClass} {...bind('price')} />
        </div>
        {creating && (
          <div>
            {label('seats', 'Seats')}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_SEATS}
              className={fieldClass}
              {...bind('seats')}
            />
          </div>
        )}
      </div>

      {problem && (
        <p role="alert" className={formAlertClass}>
          {problem}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButtonClass}>
          {creating ? (busy ? 'Creating…' : 'Create event') : busy ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" onClick={props.onCancel} className={secondaryButtonClass}>
          Cancel
        </button>
      </div>
    </form>
  );
}
