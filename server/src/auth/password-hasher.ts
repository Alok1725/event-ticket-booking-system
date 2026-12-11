import bcrypt from 'bcryptjs';

export interface PasswordHasher {
  hash(password: string): Promise<string>;
}

export class BcryptPasswordHasher implements PasswordHasher {
  /** @param rounds bcrypt cost factor: each +1 doubles the work per hash. */
  constructor(private readonly rounds: number) {}

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.rounds);
  }
}
