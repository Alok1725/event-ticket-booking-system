import type { PasswordHasher } from './password-hasher.js';
import type { TokenService } from './token-service.js';
import type { User } from './user.js';
import type { UserRepository } from './user.repository.js';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: User;
}

export class AuthService {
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
}
