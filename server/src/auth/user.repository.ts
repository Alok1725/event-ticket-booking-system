import type pg from 'pg';
import { isUniqueViolation } from '../shared/db/pg-errors.js';
import { ConflictError } from '../shared/errors.js';
import type { User } from './user.js';

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
}

export interface UserRepository {
  create(user: NewUser): Promise<User>;
}

export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: pg.Pool) {}

  async create(user: NewUser): Promise<User> {
    // No "does this email exist?" query first: two requests could both pass it.
    // The unique constraint is the single source of truth, even under races.
    try {
      const { rows } = await this.pool.query<User>(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, role`,
        [user.name, user.email, user.passwordHash],
      );
      return rows[0] as User;
    } catch (error) {
      if (isUniqueViolation(error, 'users_email_key')) {
        throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      throw error;
    }
  }
}
