import { randomUUID } from 'node:crypto';
import { UnauthenticatedError } from '../shared/errors.js';
import type { PasswordHasher } from './password-hasher.js';
import type { TokenService } from './token-service.js';
import type { User } from './user.js';
import type { UserRepository } from './user.repository.js';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: User;
}

export class AuthService {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create({ name: input.name, email: input.email, passwordHash });
    return { token: this.tokens.issue(user), user };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const found = await this.users.findByEmail(input.email);
    // Verify even when the email is unknown, against a throwaway hash of the
    // same cost: otherwise that path answers faster and response timing
    // would reveal which emails have accounts.
    const hash = found?.passwordHash ?? (await this.hashForUnknownEmail());
    const passwordMatches = await this.hasher.verify(input.password, hash);
    if (!found || !passwordMatches) {
      // One error for both cases, so the response never reveals which emails exist.
      throw new UnauthenticatedError('INVALID_CREDENTIALS', 'Email or password is incorrect');
    }
    const user: User = { id: found.id, name: found.name, email: found.email, role: found.role };
    return { token: this.tokens.issue(user), user };
  }

  private hashForUnknownEmail(): Promise<string> {
    this.dummyHash ??= this.hasher.hash(randomUUID());
    return this.dummyHash;
  }
}
