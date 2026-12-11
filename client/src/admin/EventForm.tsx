import type { EventDetails, NewEvent, TicketEvent } from '../api/types';

export type EventFormProps =
  | { mode: 'create'; onSave: (input: NewEvent) => Promise<void>; onCancel: () => void }
  | {
      mode: 'edit';
      event: TicketEvent;
      onSave: (details: EventDetails) => Promise<void>;
      onCancel: () => void;
    };

// RED stub: the tests come first.
export function EventForm(_props: EventFormProps) {
  return null;
}
