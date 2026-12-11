import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { AuthenticatedUser, User } from './user.js';

export interface TokenService {
  issue(user: Pick<User, 'id' | 'role'>): string;
  /** The user a token proves, or null if it is invalid, expired or malformed. */
  verify(token: string): AuthenticatedUser | null;
}

const claimsSchema = z.object({
  sub: z.uuid(),
  role: z.enum(['user', 'admin']),
});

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

  verify(token: string): AuthenticatedUser | null {
    let payload: unknown;
    try {
      // Accept only the algorithm we sign with: this rejects unsigned "none"
      // tokens and attacks that swap in a different algorithm.
      payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
    } catch {
      return null;
    }
    // A correctly signed token can still carry claims we do not expect.
    const claims = claimsSchema.safeParse(payload);
    return claims.success ? { id: claims.data.sub, role: claims.data.role } : null;
  }
}
