// Conversions between what a form box holds (text) and what the API wants.

/**
 * "1499.5" -> 149950. Done on the digits, not with floats, so "0.29" is
 * exactly 29 paise. Anything other than plain rupees with up to two
 * decimals gives null.
 */
export function rupeesToPaise(text: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const [, rupees = '', paise = ''] = match;
  return Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
}

/** 149950 -> "1499.50"; whole amounts drop the decimals. */
export function paiseToRupees(paise: number): string {
  const rupees = String(Math.floor(paise / 100));
  const rest = paise % 100;
  return rest === 0 ? rupees : `${rupees}.${String(rest).padStart(2, '0')}`;
}

const pad = (part: number) => String(part).padStart(2, '0');

/** An instant as the viewer's local "yyyy-mm-ddThh:mm", for a datetime-local box. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A datetime-local value, read in the viewer's time zone, as an exact ISO instant. */
export function fromLocalInput(value: string): string | null {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}
