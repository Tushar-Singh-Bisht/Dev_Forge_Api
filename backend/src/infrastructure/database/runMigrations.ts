import { loadConfig } from '../../config/env';
import { createDatabaseClient } from './createDatabase';
import { runMigrations } from './migrator';

async function main(): Promise<void> {
  const config = loadConfig();
  const db = createDatabaseClient(config);
  try {
    const applied = await runMigrations(db);
    // eslint-disable-next-line no-console
    console.log(
      applied.length > 0
        ? `Applied migrations: ${applied.join(', ')}`
        : 'Database schema is already up to date.'
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
