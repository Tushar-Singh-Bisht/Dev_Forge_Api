import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher } from '../../src/infrastructure/security/passwordHasher';
import { JwtTokenService } from '../../src/infrastructure/security/tokenService';
import { toPostgresPlaceholders } from '../../src/infrastructure/database/postgresClient';
import { loadConfig } from '../../src/config/env';

describe('Security & Configuration Primitives', () => {
  it('hashes and verifies passwords using salted scrypt', async () => {
    const hasher = new ScryptPasswordHasher();
    const h1 = await hasher.hash('StrongPass123');
    const h2 = await hasher.hash('StrongPass123');

    expect(h1).not.toBe(h2); // Unique random salts
    expect(h1.startsWith('scrypt$')).toBe(true);
    expect(await hasher.verify('StrongPass123', h1)).toBe(true);
    expect(await hasher.verify('WrongPass123', h1)).toBe(false);
    expect(await hasher.verify('StrongPass123', 'malformed-hash')).toBe(false);
  });

  it('signs and verifies JWT access tokens and rejects tampered tokens', () => {
    const tokens = new JwtTokenService('a-very-secure-32-character-secret-key!', 900);
    const jwt = tokens.signAccessToken({
      sub: 'user-1',
      email: 'dev@example.com',
      role: 'user',
    });

    const decoded = tokens.verifyAccessToken(jwt);
    expect(decoded).toEqual({ sub: 'user-1', email: 'dev@example.com', role: 'user' });

    const tampered = `${jwt.slice(0, -4)}xxxx`;
    expect(() => tokens.verifyAccessToken(tampered)).toThrow();

    const opaque = tokens.generateOpaqueToken();
    expect(opaque.length).toBeGreaterThan(30);
    expect(tokens.hashOpaqueToken(opaque)).toHaveLength(64);
  });

  it('converts positional placeholders to PostgreSQL $n safely', () => {
    const sql = `SELECT * FROM diary WHERE user_id = ? AND title != 'why?' AND difficulty = ?`;
    expect(toPostgresPlaceholders(sql)).toBe(
      `SELECT * FROM diary WHERE user_id = $1 AND title != 'why?' AND difficulty = $2`
    );
  });

  it('enforces strict config validation for production and postgres', () => {
    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'devforge-local-development-secret-key-change-me',
      })
    ).toThrow();

    expect(() =>
      loadConfig({
        DB_CLIENT: 'postgres',
        DATABASE_URL: '',
      })
    ).toThrow();
  });
});
