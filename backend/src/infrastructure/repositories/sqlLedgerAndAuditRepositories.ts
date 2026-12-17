import { DbSession } from '../../application/ports/database';
import { AuditLogRepository, XpLedgerRepository } from '../../application/ports/repositories';
import { AuditLog, XpLedgerEntry, XpSourceType } from '../../domain/entities';

interface XpLedgerRow {
  id: string;
  user_id: string;
  source_type: string;
  source_id: string;
  delta_xp: number | string;
  reason: string;
  created_at: string;
}

interface AuditLogRow {
  id: string;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata_json: string;
  created_at: string;
}

export class SqlXpLedgerRepository implements XpLedgerRepository {
  constructor(private readonly db: DbSession) {}

  private session(tx?: DbSession): DbSession {
    return tx ?? this.db;
  }

  async append(entry: XpLedgerEntry, tx?: DbSession): Promise<void> {
    await this.session(tx).execute(
      `INSERT INTO xp_ledger (id, user_id, source_type, source_id, delta_xp, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.userId,
        entry.sourceType,
        entry.sourceId,
        entry.deltaXp,
        entry.reason,
        entry.createdAt,
      ]
    );
  }

  async sumForUser(userId: string, tx?: DbSession): Promise<number> {
    const res = await this.session(tx).query<{ total: number | string | null }>(
      'SELECT COALESCE(SUM(delta_xp), 0) AS total FROM xp_ledger WHERE user_id = ?',
      [userId]
    );
    return Math.max(0, Number(res.rows[0]?.total ?? 0));
  }

  async hasRewardForSource(
    userId: string,
    sourceType: XpSourceType,
    sourceId: string,
    tx?: DbSession
  ): Promise<boolean> {
    const res = await this.session(tx).query<{ cnt: number | string }>(
      'SELECT COUNT(*) AS cnt FROM xp_ledger WHERE user_id = ? AND source_type = ? AND source_id = ?',
      [userId, sourceType, sourceId]
    );
    return Number(res.rows[0]?.cnt ?? 0) > 0;
  }

  async listRecentByUser(userId: string, limit: number, tx?: DbSession): Promise<XpLedgerEntry[]> {
    const res = await this.session(tx).query<XpLedgerRow>(
      'SELECT * FROM xp_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      [userId, limit]
    );
    return res.rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      sourceType: r.source_type as XpSourceType,
      sourceId: r.source_id,
      deltaXp: Number(r.delta_xp),
      reason: r.reason,
      createdAt: r.created_at,
    }));
  }
}

export class SqlAuditLogRepository implements AuditLogRepository {
  constructor(private readonly db: DbSession) {}

  private session(tx?: DbSession): DbSession {
    return tx ?? this.db;
  }

  async record(entry: AuditLog, tx?: DbSession): Promise<void> {
    await this.session(tx).execute(
      `INSERT INTO audit_logs (
        id, user_id, action, resource_type, resource_id, ip_address, user_agent, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.userId,
        entry.action,
        entry.resourceType,
        entry.resourceId,
        entry.ipAddress,
        entry.userAgent,
        JSON.stringify(entry.metadata ?? {}),
        entry.createdAt,
      ]
    );
  }

  async listByUser(userId: string, limit: number, tx?: DbSession): Promise<AuditLog[]> {
    const res = await this.session(tx).query<AuditLogRow>(
      'SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      [userId, limit]
    );
    return res.rows.map((r) => {
      let metadata: Record<string, unknown> = {};
      try {
        metadata = JSON.parse(r.metadata_json) as Record<string, unknown>;
      } catch {
        metadata = {};
      }
      return {
        id: r.id,
        userId: r.user_id,
        action: r.action,
        resourceType: r.resource_type,
        resourceId: r.resource_id,
        ipAddress: r.ip_address,
        userAgent: r.user_agent,
        metadata,
        createdAt: r.created_at,
      };
    });
  }
}
