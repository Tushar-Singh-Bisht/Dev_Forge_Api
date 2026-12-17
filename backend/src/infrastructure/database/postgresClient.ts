import { Pool, PoolClient } from 'pg';
import { DatabaseClient, DbSession, QueryResult } from '../../application/ports/database';

/**
 * Translates portable `?` positional placeholders to PostgreSQL `$1, $2, ...`
 * while skipping `?` characters inside single-quoted string literals.
 */
export function toPostgresPlaceholders(sql: string): string {
  let index = 0;
  let out = '';
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (ch === '?' && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

class PostgresTxSession implements DbSession {
  public readonly dialect = 'postgres' as const;

  constructor(private readonly client: PoolClient) {}

  async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const res = await this.client.query(toPostgresPlaceholders(sql), params);
    return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
    const res = await this.client.query(toPostgresPlaceholders(sql), params);
    return { rowCount: res.rowCount ?? 0 };
  }
}

export class PostgresDatabase implements DatabaseClient {
  public readonly dialect = 'postgres' as const;
  private readonly pool: Pool;

  constructor(connectionString: string, maxPoolSize = 20) {
    this.pool = new Pool({
      connectionString,
      max: maxPoolSize,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const res = await this.pool.query(toPostgresPlaceholders(sql), params);
    return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
    const res = await this.pool.query(toPostgresPlaceholders(sql), params);
    return { rowCount: res.rowCount ?? 0 };
  }

  async transaction<T>(fn: (tx: DbSession) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const txSession = new PostgresTxSession(client);
      const result = await fn(txSession);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
