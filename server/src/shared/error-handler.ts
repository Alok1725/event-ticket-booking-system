import type { ErrorRequestHandler } from 'express';
import { DomainError } from './errors.js';

// Express recognises an error handler by its four parameters, so `_next`
// must stay even though it is unused.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof DomainError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  // Anything else is a bug or an infrastructure failure: log the details for
  // us, but never send them to the client, where they could leak internals.
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};
