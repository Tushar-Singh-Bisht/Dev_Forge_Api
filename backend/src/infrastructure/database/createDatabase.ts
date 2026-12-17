import { AppConfig } from '../../config/env';
import { DatabaseClient } from '../../application/ports/database';
import { SqliteDatabase } from './sqliteClient';
import { PostgresDatabase } from './postgresClient';

export function createDatabaseClient(config: Pick<AppConfig, 'DB_CLIENT' | 'SQLITE_PATH' | 'DATABASE_URL' | 'DB_POOL_MAX'>): DatabaseClient {
  if (config.DB_CLIENT === 'postgres') {
    if (!config.DATABASE_URL) {
      throw new Error('DATABASE_URL is required for PostgreSQL client');
    }
    return new PostgresDatabase(config.DATABASE_URL, config.DB_POOL_MAX);
  }
  return new SqliteDatabase(config.SQLITE_PATH);
}
