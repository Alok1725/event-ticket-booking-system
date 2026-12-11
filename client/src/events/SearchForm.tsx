import { useState, type ChangeEvent, type SubmitEvent } from 'react';
import { CATEGORIES, type EventFilters } from '../api/types';

const EMPTY = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};
type FormValues = typeof EMPTY;

const fieldClass =
  'mt-1 w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-ink shadow-sm focus:border-stamp focus:outline-none focus:ring-2 focus:ring-stamp/30';
const labelClass = 'block text-sm font-medium text-ink-soft';

/** Catches inverted ranges here, so the user is told before a request is sent. */
function findProblem(values: FormValues): string | null {
  if (values.minPrice && values.maxPrice && Number(values.minPrice) > Number(values.maxPrice)) {
    return 'Min price cannot be more than max price.';
  }
  // yyyy-mm-dd strings sort the same way as the dates they name.
  if (values.from && values.to && values.from > values.to) {
    return 'From date cannot be after to date.';
  }
  return null;
}

/** A yyyy-mm-dd day plus a local time of day, as an exact instant for the API. */
function localInstant(day: string, time: string): string {
  return day ? new Date(`${day}T${time}`).toISOString() : '';
}

function toPaise(rupees: string): string {
  return rupees ? String(Math.round(Number(rupees) * 100)) : '';
}

export function SearchForm({ onSearch }: { onSearch: (filters: EventFilters) => void }) {
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);

  const bind = (key: keyof FormValues) => ({
    id: `search-${key}`,
    value: values[key],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
    },
  });

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = findProblem(values);
    setProblem(found);
    if (found) {
      return;
    }
    onSearch({
      name: values.name,
      venue: values.venue,
      category: values.category,
      // A whole calendar day in the viewer's time zone: from its first to its last moment.
      from: localInstant(values.from, '00:00:00'),
      to: localInstant(values.to, '23:59:59.999'),
      minPrice: toPaise(values.minPrice),
      maxPrice: toPaise(values.maxPrice),
    });
  }

  function clear() {
    setValues(EMPTY);
    setProblem(null);
    onSearch({});
  }

  return (
    <form
      role="search"
      aria-label="Search events"
      onSubmit={submit}
      noValidate
      className="rounded-2xl bg-white/70 p-5 shadow-sm ring-1 ring-ink/10"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <label htmlFor="search-name" className={labelClass}>
            Event name
          </label>
          <input type="search" className={fieldClass} {...bind('name')} />
        </div>
        <div>
          <label htmlFor="search-venue" className={labelClass}>
            Venue
          </label>
          <input type="text" className={fieldClass} {...bind('venue')} />
        </div>
        <div>
          <label htmlFor="search-category" className={labelClass}>
            Category
          </label>
          <select className={fieldClass} {...bind('category')}>
            <option value="">Any category</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category.charAt(0).toUpperCase() + category.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="search-from" className={labelClass}>
            From date
          </label>
          <input type="date" className={fieldClass} {...bind('from')} />
        </div>
        <div>
          <label htmlFor="search-to" className={labelClass}>
            To date
          </label>
          <input type="date" className={fieldClass} {...bind('to')} />
        </div>
        <div>
          <label htmlFor="search-minPrice" className={labelClass}>
            Min price (₹)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            className={fieldClass}
            {...bind('minPrice')}
          />
        </div>
        <div>
          <label htmlFor="search-maxPrice" className={labelClass}>
            Max price (₹)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            className={fieldClass}
            {...bind('maxPrice')}
          />
        </div>
      </div>

      {problem && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-stamp/10 px-3 py-2 text-sm font-medium text-stamp-deep"
        >
          {problem}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit"
          className="rounded-full bg-stamp px-6 py-2 font-semibold text-white shadow-sm hover:bg-stamp-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
        >
          Search
        </button>
        <button
          type="button"
          onClick={clear}
          className="rounded-full px-5 py-2 font-semibold text-ink-soft ring-1 ring-ink/20 hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
        >
          Clear
        </button>
      </div>
    </form>
  );
}
