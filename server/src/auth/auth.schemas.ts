import { z } from 'zod';

// bcrypt only uses the first 72 bytes of a password; anything longer would be
// silently ignored, so it is rejected instead. Bytes, not characters: "é" is 2.
const BCRYPT_MAX_BYTES = 72;

// strictObject rejects unknown keys, so a client can never smuggle in "role".
export const registerSchema = z.strictObject({
  name: z.string().trim().min(1, 'is required').max(100, 'must be at most 100 characters'),
  email: z.string().trim().toLowerCase().pipe(z.email('must be a valid email address')),
  password: z
    .string()
    .min(8, 'must be at least 8 characters')
    .refine((password) => Buffer.byteLength(password, 'utf8') <= BCRYPT_MAX_BYTES, {
      error: `must be at most ${String(BCRYPT_MAX_BYTES)} bytes`,
    }),
});
