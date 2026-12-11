export interface Config {
  databaseUrl: string;
  port: number;
  auth: { jwtSecret: string; tokenTtlSeconds: number; bcryptRounds: number };
}

export function loadConfig(_env: Record<string, string | undefined>): Config {
  throw new Error('not implemented');
}
