import type { ErrorRequestHandler } from 'express';
import { DomainError } from './errors.js';

// Express recognises an error handler by its four parameters, so `_next`
// must stay even though it is unused.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof DomainError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  if (isMalformedJsonError(err)) {
    res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
    return;
  }

  // Anything else is a bug or an infrastructure failure: log the details for
  // us, but never send them to the client, where they could leak internals.
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};

// express.json() reports unparsable bodies as a SyntaxError tagged with this type.
function isMalformedJsonError(err: unknown): boolean {
  return err instanceof SyntaxError && 'type' in err && err.type === 'entity.parse.failed';
}
