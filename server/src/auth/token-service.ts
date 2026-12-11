import jwt from 'jsonwebtoken';
import type { User } from './user.js';

export interface TokenService {
  issue(user: Pick<User, 'id' | 'role'>): string;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly ttlSeconds: number,
  ) {}

  issue(user: Pick<User, 'id' | 'role'>): string {
    return jwt.sign({ role: user.role }, this.secret, {
      subject: user.id,
      expiresIn: this.ttlSeconds,
      algorithm: 'HS256',
    });
  }
}
