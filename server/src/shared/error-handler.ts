import type { ErrorRequestHandler } from 'express';
import { DomainError } from './errors.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof DomainError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  next(err);
};
