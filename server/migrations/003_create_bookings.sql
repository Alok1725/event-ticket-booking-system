CREATE TABLE bookings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  -- RESTRICT: an event with any booking (even a cancelled one) cannot be
  -- deleted, so booking history never points at a missing event.
  event_id     uuid NOT NULL REFERENCES events (id) ON DELETE RESTRICT,
  tickets      integer NOT NULL CHECK (tickets >= 1),
  -- Price at booking time x tickets, stored so later price changes cannot
  -- alter it. bigint: 100,000 tickets x 100,000,000 paise exceeds integer.
  total_paise  bigint NOT NULL CHECK (total_paise >= 0),
  status       text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  booked_at    timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  -- A cancellation time exists exactly when the booking is cancelled.
  CONSTRAINT bookings_cancelled_at_check CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

-- "My bookings" looks up by user; the foreign key check on event delete looks up by event.
CREATE INDEX bookings_user_id_idx ON bookings (user_id);
CREATE INDEX bookings_event_id_idx ON bookings (event_id);
