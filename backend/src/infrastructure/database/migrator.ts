import { DatabaseClient } from '../../application/ports/database';
import { Migration, migration001InitialSchema } from './migrations/001_initial_schema';
import { migration002HardeningConstraints } from './migrations/002_hardening_constraints';

const MIGRATIONS: Migration[] = [migration001InitialSchema, migration002HardeningConstraints];

export async function runMigrations(db: DatabaseClient): Promise<string[]> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `);

  const appliedResult = await db.query<{ version: string }>(
    'SELECT version FROM schema_migrations'
  );
  const applied = new Set(appliedResult.rows.map((r) => r.version));
  const newlyApplied: string[] = [];

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) {
      continue;
    }

    await db.transaction(async (tx) => {
      for (const stmt of migration.statements) {
        await tx.execute(stmt);
      }
      await tx.execute(
        'INSERT INTO schema_migrations (version, description, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.description, new Date().toISOString()]
      );
    });

    newlyApplied.push(migration.version);
  }

  return newlyApplied;
}
