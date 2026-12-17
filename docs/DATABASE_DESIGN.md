# Database Design — DevForge

## 1. Relational Schema & ER Overview

DevForge uses a normalized relational schema (`001_initial_schema.ts`) enforced with `FOREIGN KEY`, `CHECK`, and `UNIQUE` constraints across both SQLite and PostgreSQL.

```
users (1) ──< (N) refresh_tokens
  │
  ├──< (N) diary_entries >── (0..1) goals (1) ──< (N) goal_milestones
  │
  ├──< (N) xp_ledger
  │
  └──< (N) audit_logs
```

---

## 2. Tables & Constraints

| Table | Purpose | Key Constraints |
|---|---|---|
| `schema_migrations` | Tracks applied SQL migration versions | `PRIMARY KEY (version)` |
| `users` | Developer account, profile, gamification stats | `UNIQUE (email)`, `CHECK (role IN ...)`, `CHECK (total_xp >= 0)`, `CHECK (level >= 1)`, `CHECK (daily_hour_goal > 0 AND daily_hour_goal <= 24)` |
| `refresh_tokens` | Hashed opaque refresh tokens with rotation family | `UNIQUE (token_hash)`, `FK user_id -> users(id) ON DELETE CASCADE` |
| `goals` | Learning goals with status, priority, deadline | `FK user_id -> users(id) ON DELETE CASCADE`, `CHECK (progress BETWEEN 0 AND 100)` |
| `goal_milestones` | Ordered checklist items belonging to a goal | `FK goal_id -> goals(id) ON DELETE CASCADE`, `CHECK (is_completed IN (0, 1))` |
| `diary_entries` | Daily coding journal entries (soft-deletable) | `FK user_id -> users(id) ON DELETE CASCADE`, `FK goal_id -> goals(id) ON DELETE SET NULL`, `UNIQUE (user_id, idempotency_key)`, `CHECK (coding_hours > 0 AND coding_hours <= 24)` |
| `xp_ledger` | Immutable ledger of every XP grant/adjustment | `FK user_id -> users(id) ON DELETE CASCADE`, `CHECK (source_type IN ('diary_entry', 'goal_completion'))` |
| `audit_logs` | Security & mutation audit trail | `FK user_id -> users(id) ON DELETE SET NULL` |

---

## 3. Indexing Strategy & Query Optimization

1. **`idx_diary_user_active_date (user_id, deleted_at, activity_date DESC)`**
   - Supports filtered pagination (`WHERE user_id = ? AND deleted_at IS NULL ORDER BY activity_date DESC`) and distinct activity-date scans for streak calculation without full table scans.
2. **`idx_diary_user_lang (user_id, programming_language)`** and **`idx_diary_user_goal (user_id, goal_id)`**
   - Accelerates language filters and goal logged-hour aggregations.
3. **`idx_goals_user_status (user_id, status, created_at DESC)`** & **`idx_milestones_goal_pos (goal_id, position)`**
   - `SqlGoalRepository.listByUser` eliminates N+1 queries by fetching all matching goals in Query 1 and batch-loading all milestones via `WHERE goal_id IN (...)` in Query 2.
4. **`idx_xp_ledger_user_source (user_id, source_type, source_id)`**
   - Prevents duplicate goal-completion XP bonuses via fast indexed existence checks.
5. **`idx_refresh_tokens_family (family_id)`** & **`idx_audit_logs_user_created (user_id, created_at DESC)`**
   - Supports instant O(log N) family revocation on token reuse and fast audit log retrieval.

---

## 4. Soft Deletion & Data Integrity

- `diary_entries` uses `deleted_at` soft deletion so deleted records preserve auditability while immediately reversing their XP via a negative `xp_ledger` entry and recalculating streaks inside the same transaction.
- `goals` uses `ON DELETE SET NULL` on `diary_entries.goal_id` so deleting a goal never destroys the developer's historical diary entries.
