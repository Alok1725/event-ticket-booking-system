/** Paise to rupees for display; whole amounts drop the ".00". */
export function formatPrice(paise: number): string {
  if (paise === 0) {
    return 'Free';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

/**
 * An API instant in the viewer's own time zone (or the one given, for tests).
 * The API stores exact instants, so the local time is always correct.
 */
export function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

/** "1 ticket", "3 tickets". */
export function plural(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? '' : 's'}`;
}

/** "Sold out", "1 seat left", "12 seats left". */
export function seatsLabel(seats: number): string {
  return seats === 0 ? 'Sold out' : `${plural(seats, 'seat')} left`;
}
