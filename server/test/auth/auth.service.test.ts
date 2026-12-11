import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../src/auth/auth.service.js';
import type { PasswordHasher } from '../../src/auth/password-hasher.js';
import type { TokenService } from '../../src/auth/token-service.js';
import type { UserRepository } from '../../src/auth/user.repository.js';
import { UnauthenticatedError } from '../../src/shared/errors.js';

// Fakes stand in for the database, bcrypt and JWT: this tests a rule that
// lives inside AuthService itself, not their behaviour.
function serviceWithNoUsers() {
  const users: UserRepository = {
    create: vi.fn(),
    findByEmail: vi.fn(() => Promise.resolve(null)),
    upsertAdmin: vi.fn(),
  };
  const verify = vi.fn(() => Promise.resolve(false));
  const hasher: PasswordHasher = {
    hash: vi.fn((password: string) => Promise.resolve(`hashed:${password}`)),
    verify,
  };
  const tokens: TokenService = { issue: vi.fn(() => 'token'), verify: vi.fn() };
  return { service: new AuthService(users, hasher, tokens), verify };
}

describe('AuthService.login', () => {
  it('still checks a password when the email is unknown, so both failures take as long', async () => {
    const { service, verify } = serviceWithNoUsers();

    await expect(
      service.login({ email: 'nobody@example.com', password: 'guess' }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);

    expect(verify).toHaveBeenCalledTimes(1);
  });
});
