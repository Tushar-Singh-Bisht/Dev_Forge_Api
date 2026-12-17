import { DbSession } from '../../application/ports/database';
import {
  CreateUserInput,
  UpdateGamificationInput,
  UpdateProfileInput,
  UserRepository,
} from '../../application/ports/repositories';
import { ExperienceLevel, User, UserRole } from '../../domain/entities';
import { ConflictError, NotFoundError } from '../../domain/errors';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  bio: string;
  github_url: string | null;
  linkedin_url: string | null;
  favorite_stack_json: string;
  experience_level: string;
  avatar_url: string | null;
  total_xp: number | string;
  level: number | string;
  current_streak: number | string;
  longest_streak: number | string;
  last_active_date: string | null;
  daily_hour_goal: number | string;
  created_at: string;
  updated_at: string;
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role as UserRole,
    bio: row.bio,
    githubUrl: row.github_url,
    linkedinUrl: row.linkedin_url,
    favoriteStack: parseJsonArray(row.favorite_stack_json),
    experienceLevel: row.experience_level as ExperienceLevel,
    avatarUrl: row.avatar_url,
    totalXp: Number(row.total_xp),
    level: Number(row.level),
    currentStreak: Number(row.current_streak),
    longestStreak: Number(row.longest_streak),
    lastActiveDate: row.last_active_date,
    dailyHourGoal: Number(row.daily_hour_goal),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqlUserRepository implements UserRepository {
  constructor(private readonly db: DbSession) {}

  private session(tx?: DbSession): DbSession {
    return tx ?? this.db;
  }

  async findById(id: string, tx?: DbSession): Promise<User | null> {
    const res = await this.session(tx).query<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async findByEmail(email: string, tx?: DbSession): Promise<User | null> {
    const res = await this.session(tx).query<UserRow>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER(?)',
      [email]
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async create(input: CreateUserInput, tx?: DbSession): Promise<User> {
    const db = this.session(tx);
    try {
      await db.execute(
        `INSERT INTO users (
          id, name, email, password_hash, role, bio, favorite_stack_json,
          experience_level, total_xp, level, current_streak, longest_streak,
          daily_hour_goal, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, '', ?, ?, 0, 1, 0, 0, 2.0, ?, ?)`,
        [
          input.id,
          input.name,
          input.email.toLowerCase(),
          input.passwordHash,
          input.role,
          JSON.stringify(input.favoriteStack),
          input.experienceLevel,
          input.createdAt,
          input.createdAt,
        ]
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE') || msg.includes('duplicate key')) {
        throw new ConflictError('An account with this email already exists');
      }
      throw err;
    }
    const created = await this.findById(input.id, db);
    if (!created) {
      throw new Error('User creation failed unexpectedly');
    }
    return created;
  }

  async updateProfile(userId: string, input: UpdateProfileInput, tx?: DbSession): Promise<User> {
    const db = this.session(tx);
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.name !== undefined) {
      sets.push('name = ?');
      params.push(input.name);
    }
    if (input.bio !== undefined) {
      sets.push('bio = ?');
      params.push(input.bio);
    }
    if (input.githubUrl !== undefined) {
      sets.push('github_url = ?');
      params.push(input.githubUrl);
    }
    if (input.linkedinUrl !== undefined) {
      sets.push('linkedin_url = ?');
      params.push(input.linkedinUrl);
    }
    if (input.favoriteStack !== undefined) {
      sets.push('favorite_stack_json = ?');
      params.push(JSON.stringify(input.favoriteStack));
    }
    if (input.experienceLevel !== undefined) {
      sets.push('experience_level = ?');
      params.push(input.experienceLevel);
    }
    if (input.avatarUrl !== undefined) {
      sets.push('avatar_url = ?');
      params.push(input.avatarUrl);
    }
    if (input.dailyHourGoal !== undefined) {
      sets.push('daily_hour_goal = ?');
      params.push(input.dailyHourGoal);
    }

    const now = new Date().toISOString();
    sets.push('updated_at = ?');
    params.push(now, userId);

    const res = await db.execute(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
    if (res.rowCount === 0) {
      throw new NotFoundError('User');
    }
    const updated = await this.findById(userId, db);
    if (!updated) throw new NotFoundError('User');
    return updated;
  }

  async updatePasswordHash(userId: string, passwordHash: string, tx?: DbSession): Promise<void> {
    const res = await this.session(tx).execute(
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
      [passwordHash, new Date().toISOString(), userId]
    );
    if (res.rowCount === 0) {
      throw new NotFoundError('User');
    }
  }

  async updateGamification(
    userId: string,
    input: UpdateGamificationInput,
    tx?: DbSession
  ): Promise<User> {
    const db = this.session(tx);
    const res = await db.execute(
      `UPDATE users
       SET total_xp = ?, level = ?, current_streak = ?, longest_streak = ?,
           last_active_date = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.totalXp,
        input.level,
        input.currentStreak,
        input.longestStreak,
        input.lastActiveDate,
        new Date().toISOString(),
        userId,
      ]
    );
    if (res.rowCount === 0) {
      throw new NotFoundError('User');
    }
    const updated = await this.findById(userId, db);
    if (!updated) throw new NotFoundError('User');
    return updated;
  }
}
