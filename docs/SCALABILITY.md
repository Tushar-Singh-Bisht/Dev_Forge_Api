# Scalability & Performance — DevForge

## 1. Current Performance Profile

- **Zero N+1 Queries:** `SqlGoalRepository.listByUser` loads goals and milestones in exactly 2 queries regardless of goal count.
- **Indexed Access Paths:** Diary list, streak date scans, XP ledger checks, and refresh token lookups all hit dedicated composite/unique B-tree indexes.
- **Frontend Bundle Splitting:** `App.tsx` lazy-loads authenticated workspace pages (`Dashboard`, `Diary`, `Goals`, `Analytics`, `Profile`), and `vite.config.ts` splits `react` and `recharts` into separate cacheable vendor chunks.

---

## 2. Scaling Trajectory (1x → 10x → 100x)

| Scale Tier | Bottleneck | Architectural Evolution |
|---|---|---|
| **1x (Single Node, < 5k users)** | Minimal | SQLite WAL or single PostgreSQL instance; in-memory `InMemoryRateLimiter` & `MetricsRegistry`. |
| **10x (Multi-Instance API, ~50k users)** | In-memory rate-limit state diverges across instances; analytics `listAllForUser` scans grow | 1. Swap `InMemoryRateLimiter` for a Redis-backed sliding-window store.<br>2. Move `AnalyticsService` aggregations from JS loops over `listAllForUser` into SQL `DATE_TRUNC` / `GROUP BY` queries with short-TTL Redis caching invalidated on diary writes.<br>3. Run PostgreSQL with PgBouncer connection pooling. |
| **100x (500k+ users, high write throughput)** | `diary_entries` and `xp_ledger` table sizes; synchronous streak recomputation on every write | 1. Partition `diary_entries` and `audit_logs` by user hash or time range.<br>2. Read replicas for `AnalyticsService` (`GET /dashboard`, `GET /analytics`).<br>3. Maintain incremental streak snapshots or async materialized rollups via an Outbox + worker queue for non-critical leaderboard/digest emails. |
