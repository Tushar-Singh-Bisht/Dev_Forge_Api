import { DbSession } from '../../application/ports/database';
import {
  CreateDiaryInput,
  DiaryListQuery,
  DiaryRepository,
  PaginatedResult,
  UpdateDiaryInput,
} from '../../application/ports/repositories';
import { DiaryEntry, Difficulty, Mood } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';

interface DiaryRow {
  id: string;
  user_id: string;
  goal_id: string | null;
  title: string;
  description: string;
  programming_language: string;
  difficulty: string;
  coding_hours: number | string;
  mood: string;
  tags_json: string;
  resources_json: string;
  xp_earned: number | string;
  activity_date: string;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const SORT_COLUMN_MAP: Record<DiaryListQuery['sortBy'], string> = {
  activityDate: 'activity_date',
  createdAt: 'created_at',
  codingHours: 'coding_hours',
  xpEarned: 'xp_earned',
};

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function mapDiary(row: DiaryRow): DiaryEntry {
  return {
    id: row.id,
    userId: row.user_id,
    goalId: row.goal_id,
    title: row.title,
    description: row.description,
    programmingLanguage: row.programming_language,
    difficulty: row.difficulty as Difficulty,
    codingHours: Number(row.coding_hours),
    mood: row.mood as Mood,
    tags: parseStringArray(row.tags_json),
    resources: parseStringArray(row.resources_json),
    xpEarned: Number(row.xp_earned),
    activityDate: row.activity_date,
    idempotencyKey: row.idempotency_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class SqlDiaryRepository implements DiaryRepository {
  constructor(private readonly db: DbSession) {}

  private session(tx?: DbSession): DbSession {
    return tx ?? this.db;
  }

  async create(input: CreateDiaryInput, tx?: DbSession): Promise<DiaryEntry> {
    const db = this.session(tx);
    await db.execute(
      `INSERT INTO diary_entries (
        id, user_id, goal_id, title, description, programming_language,
        difficulty, coding_hours, mood, tags_json, resources_json,
        xp_earned, activity_date, idempotency_key, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        input.id,
        input.userId,
        input.goalId,
        input.title,
        input.description,
        input.programmingLanguage,
        input.difficulty,
        input.codingHours,
        input.mood,
        JSON.stringify(input.tags),
        JSON.stringify(input.resources),
        input.xpEarned,
        input.activityDate,
        input.idempotencyKey,
        input.createdAt,
        input.createdAt,
      ]
    );
    const created = await this.findById(input.id, input.userId, db);
    if (!created) throw new Error('Diary entry creation failed unexpectedly');
    return created;
  }

  async findById(id: string, userId: string, tx?: DbSession): Promise<DiaryEntry | null> {
    const res = await this.session(tx).query<DiaryRow>(
      'SELECT * FROM diary_entries WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
      [id, userId]
    );
    return res.rows[0] ? mapDiary(res.rows[0]) : null;
  }

  async findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
    tx?: DbSession
  ): Promise<DiaryEntry | null> {
    const res = await this.session(tx).query<DiaryRow>(
      'SELECT * FROM diary_entries WHERE user_id = ? AND idempotency_key = ? AND deleted_at IS NULL',
      [userId, idempotencyKey]
    );
    return res.rows[0] ? mapDiary(res.rows[0]) : null;
  }

  async list(query: DiaryListQuery, tx?: DbSession): Promise<PaginatedResult<DiaryEntry>> {
    const db = this.session(tx);
    const conditions: string[] = ['user_id = ?', 'deleted_at IS NULL'];
    const params: unknown[] = [query.userId];

    if (query.search) {
      const pattern = `%${query.search.toLowerCase()}%`;
      conditions.push(
        '(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(tags_json) LIKE ?)'
      );
      params.push(pattern, pattern, pattern);
    }
    if (query.language) {
      conditions.push('LOWER(programming_language) = LOWER(?)');
      params.push(query.language);
    }
    if (query.difficulty) {
      conditions.push('difficulty = ?');
      params.push(query.difficulty);
    }
    if (query.mood) {
      conditions.push('mood = ?');
      params.push(query.mood);
    }
    if (query.tag) {
      conditions.push('LOWER(tags_json) LIKE ?');
      params.push(`%"${query.tag.toLowerCase()}"%`);
    }
    if (query.goalId) {
      conditions.push('goal_id = ?');
      params.push(query.goalId);
    }
    if (query.fromDate) {
      conditions.push('activity_date >= ?');
      params.push(query.fromDate);
    }
    if (query.toDate) {
      conditions.push('activity_date <= ?');
      params.push(query.toDate);
    }

    const whereClause = conditions.join(' AND ');
    const countRes = await db.query<{ total: number | string }>(
      `SELECT COUNT(*) AS total FROM diary_entries WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    const sortColumn = SORT_COLUMN_MAP[query.sortBy] ?? 'activity_date';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const offset = (query.page - 1) * query.limit;

    const dataRes = await db.query<DiaryRow>(
      `SELECT * FROM diary_entries
       WHERE ${whereClause}
       ORDER BY ${sortColumn} ${sortDir}, created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, query.limit, offset]
    );

    return {
      items: dataRes.rows.map(mapDiary),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async listAllForUser(userId: string, tx?: DbSession): Promise<DiaryEntry[]> {
    const res = await this.session(tx).query<DiaryRow>(
      `SELECT * FROM diary_entries
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY activity_date DESC, created_at DESC`,
      [userId]
    );
    return res.rows.map(mapDiary);
  }

  async update(
    id: string,
    userId: string,
    input: UpdateDiaryInput,
    updatedAt: string,
    tx?: DbSession
  ): Promise<DiaryEntry> {
    const db = this.session(tx);
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.goalId !== undefined) {
      sets.push('goal_id = ?');
      params.push(input.goalId);
    }
    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }
    if (input.programmingLanguage !== undefined) {
      sets.push('programming_language = ?');
      params.push(input.programmingLanguage);
    }
    if (input.difficulty !== undefined) {
      sets.push('difficulty = ?');
      params.push(input.difficulty);
    }
    if (input.codingHours !== undefined) {
      sets.push('coding_hours = ?');
      params.push(input.codingHours);
    }
    if (input.mood !== undefined) {
      sets.push('mood = ?');
      params.push(input.mood);
    }
    if (input.tags !== undefined) {
      sets.push('tags_json = ?');
      params.push(JSON.stringify(input.tags));
    }
    if (input.resources !== undefined) {
      sets.push('resources_json = ?');
      params.push(JSON.stringify(input.resources));
    }
    if (input.xpEarned !== undefined) {
      sets.push('xp_earned = ?');
      params.push(input.xpEarned);
    }
    if (input.activityDate !== undefined) {
      sets.push('activity_date = ?');
      params.push(input.activityDate);
    }

    sets.push('updated_at = ?');
    params.push(updatedAt, id, userId);

    const res = await db.execute(
      `UPDATE diary_entries SET ${sets.join(', ')} WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
      params
    );
    if (res.rowCount === 0) {
      throw new NotFoundError('Diary entry');
    }
    const updated = await this.findById(id, userId, db);
    if (!updated) throw new NotFoundError('Diary entry');
    return updated;
  }

  async softDelete(id: string, userId: string, deletedAt: string, tx?: DbSession): Promise<void> {
    const res = await this.session(tx).execute(
      'UPDATE diary_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
      [deletedAt, deletedAt, id, userId]
    );
    if (res.rowCount === 0) {
      throw new NotFoundError('Diary entry');
    }
  }

  async getDistinctActivityDates(userId: string, tx?: DbSession): Promise<string[]> {
    const res = await this.session(tx).query<{ activity_date: string }>(
      `SELECT DISTINCT activity_date
       FROM diary_entries
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY activity_date ASC`,
      [userId]
    );
    return res.rows.map((r) => r.activity_date);
  }

  async getCodingHoursForGoal(goalId: string, userId: string, tx?: DbSession): Promise<number> {
    const res = await this.session(tx).query<{ total_hours: number | string | null }>(
      `SELECT COALESCE(SUM(coding_hours), 0) AS total_hours
       FROM diary_entries
       WHERE user_id = ? AND goal_id = ? AND deleted_at IS NULL`,
      [userId, goalId]
    );
    return Number(res.rows[0]?.total_hours ?? 0);
  }
}
