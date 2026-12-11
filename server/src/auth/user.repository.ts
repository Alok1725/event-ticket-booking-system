import type pg from 'pg';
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
    const { rows } = await this.pool.query<User>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role`,
      [user.name, user.email, user.passwordHash],
    );
    return rows[0] as User;
  }
}
