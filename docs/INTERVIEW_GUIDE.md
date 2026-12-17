# Engineering Interview Guide — DevForge

This guide prepares you to walk senior engineers, hiring managers, and architects through the real design decisions, trade-offs, and invariants implemented in DevForge.

---

## 1. 60-Second Elevator Pitch

> "DevForge is a TypeScript full-stack developer productivity and learning-telemetry platform built as a Clean Architecture modular monolith. Developers log structured learning sessions, track coding hours via a persistent focus timer, manage milestone-driven goals, and view 365-day analytics. Under the hood, it features an immutable XP ledger, deterministic UTC streak recomputation, rotating refresh tokens with reuse detection, idempotent writes, and dual SQLite/PostgreSQL persistence with versioned SQL migrations."

---

## 2. Deep-Dive Talking Points

### Q1: Why Clean Architecture / Modular Monolith instead of standard Express MVC or Microservices?
- **Problem:** In typical Express MVC tutorials, Mongoose/SQL calls sit directly inside route controllers alongside XP increments and streak updates. That makes business rules untestable without HTTP, couples domain invariants to DB drivers, and breaks atomicity.
- **Solution:** Pure domain policies (`xpPolicy.ts`, `streakPolicy.ts`) have zero framework dependencies and run in 14ms unit tests. Application services (`DiaryService`, `GoalService`, `AuthService`) own explicit transaction boundaries (`db.transaction(...)`) and repository interfaces (`ports/repositories.ts`).
- **Why not microservices?** Users, Diary Entries, XP Ledger, Streaks, and Goals share ACID invariants. Splitting them over HTTP/queues would introduce distributed sagas and eventual consistency bugs with zero scale justification.

### Q2: How do you prevent XP drift or broken streaks when users edit, backdate, or delete diary entries?
- Instead of `UPDATE users SET total_xp = total_xp + 20`, every XP event is appended to an immutable `xp_ledger` (`+10/20/40` on create, `delta_xp` on difficulty change, `-xp` on soft delete, `+50` once on goal completion).
- `syncUserGamification()` inside the same DB transaction sums `xp_ledger` and runs `computeStreaks()` over distinct non-deleted `activity_date` values. Even if a user backdates an entry by 3 days or deletes an entry from yesterday, both `total_xp` and `current_streak` / `longest_streak` stay mathematically exact.

### Q3: How does authentication handle stolen refresh tokens and concurrent 401 refreshes?
- **Backend:** Access tokens are 15-minute `HS256` JWTs. Refresh tokens are 48-byte CSPRNG opaque tokens stored as SHA-256 digests with a `family_id`. Rotating a token marks the old row `revoked_at` + `replaced_by_hash`. If a previously rotated token is replayed, `AuthService.refresh()` detects reuse and revokes the entire `family_id`, cutting off both attacker and compromised session.
- **Frontend:** `apiClient` uses a single-flight promise (`performSingleFlightRefresh`) so 5 simultaneous `401` responses share one `/auth/refresh` request instead of triggering false-positive reuse detection!

### Q4: How do you prevent N+1 queries and duplicate submissions?
- **N+1 Prevention:** `SqlGoalRepository.listByUser` fetches matching goals in Query 1 and batch-fetches all milestones via `WHERE goal_id IN (...)` in Query 2.
- **Idempotency:** `POST /api/v1/diary` accepts an `Idempotency-Key` header/field backed by `UNIQUE(user_id, idempotency_key)` so network retries return `200` with `deduplicated: true` without double-awarding XP.

### Q5: What breaks at 10x or 100x scale, and how would you evolve it?
- At **10x** (multi-instance API behind a load balancer): replace `InMemoryRateLimiter` with Redis-backed rate limiting, push `AnalyticsService` aggregations into SQL `GROUP BY`/`DATE_TRUNC` + short-TTL Redis caching, and use PgBouncer in front of PostgreSQL.
- At **100x**: route analytics reads to PostgreSQL read replicas, partition `diary_entries` and `audit_logs`, and move non-critical exports/digests onto an outbox-backed job queue.
