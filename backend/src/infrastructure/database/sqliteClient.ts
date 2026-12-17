import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { DatabaseClient, DbSession, QueryResult } from '../../application/ports/database';

function toSqliteParams(params: unknown[]): SQLInputValue[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (
      p === null ||
      typeof p === 'string' ||
      typeof p === 'number' ||
      typeof p === 'bigint' ||
      p instanceof Uint8Array
    ) {
      return p;
    }
    return JSON.stringify(p);
  });
}

class SqliteTxSession implements DbSession {
  public readonly dialect = 'sqlite' as const;

  constructor(private readonly db: DatabaseSync) {}

  async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...toSqliteParams(params)) as unknown as T[];
    return { rows, rowCount: rows.length };
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
    const stmt = this.db.prepare(sql);
    const res = stmt.run(...toSqliteParams(params));
    return { rowCount: Number(res.changes) };
  }
}

export class SqliteDatabase implements DatabaseClient {
  public readonly dialect = 'sqlite' as const;
  private readonly db: DatabaseSync;
  // Serializes top-level write transactions so concurrent async handlers never interleave BEGIN/COMMIT
  private txTail: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      const dir = path.dirname(path.resolve(filePath));
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(filePath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    if (filePath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
  }

  async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...toSqliteParams(params)) as unknown as T[];
    return { rows, rowCount: rows.length };
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
    const stmt = this.db.prepare(sql);
    const res = stmt.run(...toSqliteParams(params));
    return { rowCount: Number(res.changes) };
  }

  async transaction<T>(fn: (tx: DbSession) => Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.txTail;
    this.txTail = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prev;
    try {
      this.db.exec('BEGIN IMMEDIATE;');
      try {
        const txSession = new SqliteTxSession(this.db);
        const result = await fn(txSession);
        this.db.exec('COMMIT;');
        return result;
      } catch (error) {
        this.db.exec('ROLLBACK;');
        throw error;
      }
    } finally {
      release();
    }
  }

  async ping(): Promise<void> {
    this.db.prepare('SELECT 1').get();
  }

  async close(): Promise<void> {
    await this.txTail;
    this.db.close();
  }
}
