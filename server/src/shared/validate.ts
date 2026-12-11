import type { z } from 'zod';
import { ValidationError } from './errors.js';

/**
 * Parses untrusted input with a zod schema. On failure, every problem is
 * reported in one message, each prefixed with its field, for example
 * "email: Invalid email address; password: must be at least 8 characters".
 */
export function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const message = result.error.issues
      .map((issue) =>
        issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
      )
      .join('; ');
    throw new ValidationError(message);
  }
  return result.data;
}
