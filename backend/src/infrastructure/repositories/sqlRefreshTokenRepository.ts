import { DbSession } from '../../application/ports/database';
import { RefreshTokenRepository } from '../../application/ports/repositories';
import { RefreshTokenRecord } from '../../domain/entities';

interface RefreshTokenRow {
  id: string;
  user_id: string;
  family_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  replaced_by_hash: string | null;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
}

function mapToken(row: RefreshTokenRow): RefreshTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    familyId: row.family_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    replacedByHash: row.replaced_by_hash,
    userAgent: row.user_agent,
    ipAddress: row.ip_address,
    createdAt: row.created_at,
  };
}

export class SqlRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly db: DbSession) {}

  private session(tx?: DbSession): DbSession {
    return tx ?? this.db;
  }

  async create(
    record: Omit<RefreshTokenRecord, 'revokedAt' | 'replacedByHash'>,
    tx?: DbSession
  ): Promise<void> {
    await this.session(tx).execute(
      `INSERT INTO refresh_tokens (
        id, user_id, family_id, token_hash, expires_at, user_agent, ip_address, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.userId,
        record.familyId,
        record.tokenHash,
        record.expiresAt,
        record.userAgent,
        record.ipAddress,
        record.createdAt,
      ]
    );
  }

  async findByTokenHash(tokenHash: string, tx?: DbSession): Promise<RefreshTokenRecord | null> {
    const res = await this.session(tx).query<RefreshTokenRow>(
      'SELECT * FROM refresh_tokens WHERE token_hash = ?',
      [tokenHash]
    );
    return res.rows[0] ? mapToken(res.rows[0]) : null;
  }

  async markRotated(
    tokenHash: string,
    replacedByHash: string,
    revokedAt: string,
    tx?: DbSession
  ): Promise<void> {
    await this.session(tx).execute(
      'UPDATE refresh_tokens SET revoked_at = ?, replaced_by_hash = ? WHERE token_hash = ?',
      [revokedAt, replacedByHash, tokenHash]
    );
  }

  async revokeFamily(familyId: string, revokedAt: string, tx?: DbSession): Promise<void> {
    await this.session(tx).execute(
      'UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE family_id = ?',
      [revokedAt, familyId]
    );
  }

  async revokeAllForUser(userId: string, revokedAt: string, tx?: DbSession): Promise<void> {
    await this.session(tx).execute(
      'UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, ?) WHERE user_id = ?',
      [revokedAt, userId]
    );
  }
}
