export interface Migration {
  version: string;
  description: string;
  statements: string[];
}

export const migration001InitialSchema: Migration = {
  version: '001_initial_schema',
  description: 'Create core DevForge tables, constraints, and analytical indexes',
  statements: [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      bio TEXT NOT NULL DEFAULT '',
      github_url TEXT,
      linkedin_url TEXT,
      favorite_stack_json TEXT NOT NULL DEFAULT '[]',
      experience_level TEXT NOT NULL DEFAULT 'beginner' CHECK (experience_level IN ('beginner', 'intermediate', 'advanced', 'senior')),
      avatar_url TEXT,
      total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
      level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
      current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
      longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
      last_active_date TEXT,
      daily_hour_goal REAL NOT NULL DEFAULT 2.0 CHECK (daily_hour_goal > 0 AND daily_hour_goal <= 24),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      family_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      replaced_by_hash TEXT,
      user_agent TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'general',
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused', 'archived')),
      progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
      target_hours REAL CHECK (target_hours IS NULL OR target_hours > 0),
      deadline TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS goal_milestones (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS diary_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      programming_language TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
      coding_hours REAL NOT NULL CHECK (coding_hours > 0 AND coding_hours <= 24),
      mood TEXT NOT NULL CHECK (mood IN ('energized', 'focused', 'neutral', 'tired', 'frustrated')),
      tags_json TEXT NOT NULL DEFAULT '[]',
      resources_json TEXT NOT NULL DEFAULT '[]',
      xp_earned INTEGER NOT NULL DEFAULT 0 CHECK (xp_earned >= 0),
      activity_date TEXT NOT NULL,
      idempotency_key TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      UNIQUE (user_id, idempotency_key)
    )`,

    `CREATE TABLE IF NOT EXISTS xp_ledger (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL CHECK (source_type IN ('diary_entry', 'goal_completion')),
      source_id TEXT NOT NULL,
      delta_xp INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,

    `CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      ip_address TEXT,
      user_agent TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    )`,

    `CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family ON refresh_tokens(family_id)`,
    `CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_goals_user_status ON goals(user_id, status, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_milestones_goal_pos ON goal_milestones(goal_id, position)`,
    `CREATE INDEX IF NOT EXISTS idx_diary_user_active_date ON diary_entries(user_id, deleted_at, activity_date DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_diary_user_lang ON diary_entries(user_id, programming_language)`,
    `CREATE INDEX IF NOT EXISTS idx_diary_user_goal ON diary_entries(user_id, goal_id)`,
    `CREATE INDEX IF NOT EXISTS idx_xp_ledger_user_source ON xp_ledger(user_id, source_type, source_id)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON audit_logs(user_id, created_at DESC)`,
  ],
};
