import type pg from 'pg';
import { isUniqueViolation } from '../shared/db/pg-errors.js';
import { ConflictError } from '../shared/errors.js';
import type { User, UserWithPasswordHash } from './user.js';

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
}

export interface UserRepository {
  create(user: NewUser): Promise<User>;
  findByEmail(email: string): Promise<UserWithPasswordHash | null>;
  /** Creates the user as an admin, or makes the existing user with that email one. */
  upsertAdmin(user: NewUser): Promise<User>;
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

  async findByEmail(email: string): Promise<UserWithPasswordHash | null> {
    const { rows } = await this.pool.query<UserWithPasswordHash>(
      `SELECT id, name, email, role, password_hash AS "passwordHash"
       FROM users WHERE email = $1`,
      [email],
    );
    return rows[0] ?? null;
  }

  async upsertAdmin(user: NewUser): Promise<User> {
    // One atomic statement: no "look up, then insert or update" race.
    const { rows } = await this.pool.query<User>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = 'admin'
       RETURNING id, name, email, role`,
      [user.name, user.email, user.passwordHash],
    );
    return rows[0] as User;
  }
}
