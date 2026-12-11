// Shared Tailwind class lists, so every form and button looks the same.

export const fieldClass =
  'mt-1 w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-ink shadow-sm focus:border-stamp focus:outline-none focus:ring-2 focus:ring-stamp/30';

export const labelClass = 'block text-sm font-medium text-ink-soft';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp';

export const primaryButtonClass = `rounded-full bg-stamp px-6 py-2 font-semibold text-white shadow-sm hover:bg-stamp-deep disabled:cursor-wait disabled:opacity-70 ${focusRing}`;

export const secondaryButtonClass = `rounded-full px-5 py-2 font-semibold text-ink-soft ring-1 ring-ink/20 hover:bg-paper-deep ${focusRing}`;

export const formAlertClass =
  'rounded-lg bg-stamp/10 px-3 py-2 text-sm font-medium text-stamp-deep';
