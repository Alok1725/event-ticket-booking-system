import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const required = {
  DATABASE_URL: 'postgres://app:secret@db.example.com:5432/ticketing',
  JWT_SECRET: 'x'.repeat(32),
};

describe('loadConfig', () => {
  it('reads the required variables and applies defaults for the rest', () => {
    expect(loadConfig(required)).toEqual({
      databaseUrl: required.DATABASE_URL,
      port: 3000,
      auth: { jwtSecret: required.JWT_SECRET, tokenTtlSeconds: 8 * 60 * 60, bcryptRounds: 12 },
    });
  });

  it('reads optional numeric settings as numbers', () => {
    const config = loadConfig({
      ...required,
      PORT: '8080',
      JWT_TTL_SECONDS: '3600',
      BCRYPT_ROUNDS: '13',
    });

    expect(config.port).toBe(8080);
    expect(config.auth.tokenTtlSeconds).toBe(3600);
    expect(config.auth.bcryptRounds).toBe(13);
  });

  it('reads CLIENT_ORIGIN, the one browser origin allowed to call the API', () => {
    expect(loadConfig({ ...required, CLIENT_ORIGIN: 'https://tickets.example.com' })).toMatchObject(
      { clientOrigin: 'https://tickets.example.com' },
    );
  });

  it('leaves clientOrigin unset when CLIENT_ORIGIN is not given', () => {
    expect(loadConfig(required).clientOrigin).toBeUndefined();
  });

  it('reports every missing variable at once', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
  });

  it.each([
    ['JWT_SECRET is shorter than 32 characters', { JWT_SECRET: 'too-short' }, 'JWT_SECRET'],
    ['DATABASE_URL is not a URL', { DATABASE_URL: 'not a url' }, 'DATABASE_URL'],
    ['PORT is not a number', { PORT: 'eighty' }, 'PORT'],
    ['BCRYPT_ROUNDS is below 10', { BCRYPT_ROUNDS: '4' }, 'BCRYPT_ROUNDS'],
    ['JWT_TTL_SECONDS is not a whole number', { JWT_TTL_SECONDS: '1.5' }, 'JWT_TTL_SECONDS'],
    ['CLIENT_ORIGIN is not a URL', { CLIENT_ORIGIN: 'tickets.example.com' }, 'CLIENT_ORIGIN'],
  ])('rejects the configuration when %s', (_case, override, variable) => {
    expect(() => loadConfig({ ...required, ...override })).toThrow(variable);
  });
});
