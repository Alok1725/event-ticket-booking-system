CREATE TABLE events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The app uppercases codes; the CHECK guarantees it, so UNIQUE is effectively case-insensitive.
  code            text NOT NULL CONSTRAINT events_code_key UNIQUE CHECK (code = upper(code)),
  name            text NOT NULL,
  venue           text NOT NULL,
  category        text NOT NULL CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
  -- timestamptz stores an absolute instant, whatever offset the client sent.
  starts_at       timestamptz NOT NULL,
  -- Money as whole paise: integers add up exactly, floats do not.
  price_paise     integer NOT NULL CHECK (price_paise >= 0),
  -- Last line of defence against overselling: seats can never go negative.
  seats_available integer NOT NULL CHECK (seats_available >= 0),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Listing and searching always filter on "starts in the future".
CREATE INDEX events_starts_at_idx ON events (starts_at);
