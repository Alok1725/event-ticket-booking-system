import { z } from 'zod';

export interface Config {
  databaseUrl: string;
  port: number;
  auth: { jwtSecret: string; tokenTtlSeconds: number; bcryptRounds: number };
  clientOrigin?: string | undefined;
}

// Environment variables are always strings; z.coerce turns numeric ones into numbers.
const envSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  // HS256 is only as strong as its secret: 32+ characters of randomness.
  JWT_SECRET: z.string().min(32),
  JWT_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(8 * 60 * 60),
  // Below 10 is too fast to slow down password guessing; above 15 makes logins sluggish.
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  // The deployed frontend's origin. Unset in development, where Vite proxies /api.
  CLIENT_ORIGIN: z.url().optional(),
});

/** Validates the environment once at startup, reporting every problem together. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
  }
  const vars = result.data;
  return {
    databaseUrl: vars.DATABASE_URL,
    port: vars.PORT,
    auth: {
      jwtSecret: vars.JWT_SECRET,
      tokenTtlSeconds: vars.JWT_TTL_SECONDS,
      bcryptRounds: vars.BCRYPT_ROUNDS,
    },
    clientOrigin: vars.CLIENT_ORIGIN,
  };
}
