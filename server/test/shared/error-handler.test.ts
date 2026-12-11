import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../src/shared/error-handler.js';
import { DomainError } from '../../src/shared/errors.js';

function appThatThrows(error: unknown) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('turns a DomainError into its status and { error: { code, message } }', async () => {
    const error = new DomainError(409, 'EXAMPLE_CONFLICT', 'Something already exists');

    const response = await request(appThatThrows(error)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: 'EXAMPLE_CONFLICT', message: 'Something already exists' },
    });
  });

  it('turns any other error into a generic 500 without leaking details, and logs it', async () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = new Error('connection to db at 10.0.0.5 failed: password=hunter2');

    const response = await request(appThatThrows(error)).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
    expect(response.text).not.toContain('hunter2');
    expect(logSpy).toHaveBeenCalledWith(error);
    logSpy.mockRestore();
  });
});
