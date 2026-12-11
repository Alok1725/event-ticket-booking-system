import { parse } from '../shared/validate.js';
import { registerSchema } from './auth.schemas.js';
import type { PasswordHasher } from './password-hasher.js';
import type { User } from './user.js';
import type { UserRepository } from './user.repository.js';

/**
 * Ensures an admin account exists with exactly these credentials. Admins can
 * never come from registration, so this is the only way to create one. Safe
 * to run repeatedly: the supplied values always win.
 */
export async function seedAdmin(
  users: UserRepository,
  hasher: PasswordHasher,
  input: unknown,
): Promise<User> {
  const { name, email, password } = parse(registerSchema, input);
  return users.upsertAdmin({ name, email, passwordHash: await hasher.hash(password) });
}
