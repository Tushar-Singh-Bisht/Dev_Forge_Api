# Technical Decisions Log (ADRs) — DevForge

## ADR-001: TypeScript Modular Monolith over Untyped Express MVC
- **Context:** `README.md` outlined a flat JavaScript Express MVC layout (`controllers/`, `models/`, `services/`).
- **Decision:** Adopt TypeScript (`strict: true`) with Clean Architecture layers (`domain`, `application`, `infrastructure`, `interfaces/http`).
- **Rationale:** Strict compile-time contracts eliminate entire classes of runtime property/null bugs across DTOs, repositories, and frontend API clients. Separating pure domain policies from Express/SQL enables deterministic millisecond unit tests and clean dependency boundaries.
- **Trade-off:** Slightly more boilerplate files (ports + adapters) compared to active-record controllers, justified by long-term maintainability and interview-grade clarity.

## ADR-002: Relational SQL (SQLite Local/Test + PostgreSQL Production) over MongoDB
- **Context:** `README.md` originally listed MongoDB/Mongoose, though zero database code existed in the repository.
- **Decision:** Use a relational schema with a clean `DatabaseClient` abstraction supporting **SQLite (`node:sqlite`)** for zero-dependency local execution and `:memory:` integration testing, and **PostgreSQL (`pg`)** for production multi-container deployments.
- **Rationale:**
  1. DevForge's core invariants—atomic diary + XP ledger + streak recalculation, foreign keys (`user_id`, `goal_id`), unique email/token constraints, and time-series analytics aggregations—fit relational ACID transactions far better than document stores.
  2. Node.js 26 includes `node:sqlite` natively, enabling real SQL constraint, foreign-key, and transaction testing in CI and local machines without requiring external DB binaries or network downloads.
  3. Switching to PostgreSQL in Docker/production requires only setting `DATABASE_URL=postgres://...` while keeping identical domain/application code.
- **Trade-off:** SQL migrations and queries must use portable ANSI SQL (avoiding SQLite-only or Postgres-only syntax quirks inside shared repositories, with minimal dialect adaptation inside `DatabaseClient`).

## ADR-003: Node Native `crypto.scrypt` over Native C++ `bcrypt`
- **Context:** `README.md` mentioned `bcrypt`. On Windows/newer Node runtimes (Node 26), native C++ addons (`bcrypt`) frequently fail installation without Visual Studio C++ Build Tools.
- **Decision:** Use Node's built-in `node:crypto.scrypt` (N=16384, r=8, p=1, 64-byte derived key, 16-byte random salt) with `crypto.timingSafeEqual`.
- **Rationale:** Memory-hard key derivation (stronger resistance against GPU/ASIC brute force than standard bcrypt), zero native build dependencies, constant-time verification, and built into Node core.
- **Trade-off:** Slightly higher CPU/memory tuning consideration under high auth concurrency; mitigated by async `scrypt` execution and per-IP/account rate limiting.

## ADR-004: Short-Lived JWT Access Tokens + Rotating Opaque Refresh Tokens
- **Context:** Basic JWT tutorials issue long-lived stateless JWTs that cannot be revoked on logout or compromise.
- **Decision:** Issue 15-minute signed JWT access tokens (`HS256`) paired with 7-day opaque `HttpOnly` cookie / body refresh tokens stored as SHA-256 hashes in `refresh_tokens` with token-family reuse detection.
- **Rationale:** If a stolen refresh token is replayed after rotation, the server detects reuse of a previously rotated token and immediately revokes the entire token family, forcing re-authentication.
- **Trade-off:** Requires a database table lookup on token refresh (negligible latency compared to security gained).

## ADR-005: Immutable XP Ledger & Deterministic Streak Recomputation
- **Context:** Storing only mutable `totalXp` and `currentStreak` counters on `users` causes silent drift when diary entries are edited, backdated, or deleted.
- **Decision:** Record every XP grant/adjustment in `xp_ledger` tied to `(source_type, source_id)` and recompute `total_xp`, `level`, `current_streak`, `longest_streak`, and `last_active_date` transactionally from authoritative `diary_entries` dates whenever an entry is created, modified, or soft-deleted.
- **Rationale:** Guarantees 100% consistency between visible diary history and gamification stats, supports idempotent retries, and eliminates bugs when users edit past entries.
- **Trade-off:** Recomputing streaks reads distinct `activity_date` values for the user within the transaction (`O(days_active)`), which is tiny for per-user queries (`< 1ms` with index `(user_id, activity_date)`).

## ADR-006: Zero External Runtime Dependencies for Rate Limiting & Metrics in Single-Node Mode
- **Context:** Redis is optional at small/medium scale; forcing Redis to start the app adds friction for local reviewers.
- **Decision:** Implement a clean `RateLimiter` interface with an in-memory sliding-window/fixed-window store (and `MetricsRegistry` exposing Prometheus-compatible text / JSON stats) with clear documentation on swapping in a Redis store for horizontal multi-instance scaling.
- **Rationale:** Matches the prompt guideline: *"Do not add infrastructure without a concrete use case."* Keeps local startup and tests fast while preserving clean extension seams.
