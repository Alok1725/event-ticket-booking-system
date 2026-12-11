import type { PasswordHasher } from './password-hasher.js';
import type { User } from './user.js';
import type { UserRepository } from './user.repository.js';

export function seedAdmin(
  _users: UserRepository,
  _hasher: PasswordHasher,
  _input: unknown,
): Promise<User> {
  return Promise.reject(new Error('not implemented'));
}
