# System Design — DevForge

## 1. System Context & Core Flows

DevForge serves browser SPA clients (and API consumers) over HTTPS through a stateless REST API backed by a relational ACID database.

```
[React SPA / Vite]
       │ HTTPS (Bearer JWT + HttpOnly Refresh Cookie)
       ▼
[Nginx Reverse Proxy (Prod)] ──► Serves static assets + proxies /api/*
       │
       ▼
[Express HTTP Transport]
  ├── Helmet / CORS / Body Cap (100kb)
  ├── Correlation ID + Structured JSON Logger + Metrics
  ├── Sliding/Fixed-Window Rate Limiter (Global + Stricter Auth)
  └── Zod Request Validation + Bearer JWT Auth
       │
       ▼
[Application Services] ◄──► [Domain Policies (XP, Level, Streak)]
  ├── AuthService
  ├── DiaryService
  ├── GoalService
  ├── AnalyticsService
  └── ProfileService
       │
       ▼
[Repository Layer (Parameterized SQL + Transactions)]
  ├── SqliteDatabase (node:sqlite) — Zero-dependency local dev & :memory: CI tests
  └── PostgresDatabase (pg Pool)   — Multi-instance production deployment
```

---

## 2. Key End-to-End Request Flows

### Flow A: Logging a Learning Session (`POST /api/v1/diary`)
1. Client sends `POST /api/v1/diary` with `Authorization: Bearer <jwt>` and optional `Idempotency-Key`.
2. Express middleware verifies JWT, validates payload via Zod (`codingHours` in `(0, 24]`, `resources` strictly `http:`/`https:`, valid `YYYY-MM-DD` `activityDate`).
3. `DiaryService.create()` checks `(userId, idempotencyKey)` to safely return existing entries on network retries without duplicating XP.
4. Inside a single `db.transaction()`:
   - Inserts row into `diary_entries`.
   - Appends immutable `+10 / +20 / +40` entry into `xp_ledger`.
   - Recomputes `total_xp`, `level`, `current_streak`, `longest_streak`, and `last_active_date` via `syncUserGamification()` and updates `users`.
   - Appends `diary.create` entry to `audit_logs`.
5. Returns `201 Created` (or `200 OK` with `deduplicated: true` on replay) containing both the entry and updated user telemetry.

### Flow B: Silent Access Token Renewal (`POST /api/v1/auth/refresh`)
1. Frontend Axios interceptor catches `401 Unauthorized` on any non-auth route.
2. **Single-flight lock** (`refreshPromise`) ensures concurrent failing requests trigger only one `/auth/refresh` call.
3. Backend hashes the opaque refresh token with SHA-256 and looks up `refresh_tokens`.
4. If `revoked_at` is already set, **reuse detection** revokes the entire `family_id`, logs `auth.refresh_token_reuse_detected`, and rejects with `401`.
5. Otherwise, backend atomically marks the old token rotated and issues a new pair (`accessToken` + `refreshToken`).

---

## 3. Dependency Failure Behavior

- **Database unreachable:** `/api/v1/health/ready` returns `503 Service Unavailable` (`status: "not_ready"`) while `/api/v1/health/live` stays `200 OK` for container liveness vs load-balancer readiness separation. Mutating routes fail inside transactions and roll back cleanly without partial XP/streak writes.
- **Database lock contention (SQLite):** Configured with `PRAGMA busy_timeout = 5000` and `WAL` mode so concurrent readers do not block writers.
- **Client network drop during diary submission:** `Idempotency-Key` prevents duplicate entries and duplicate XP awards on retry.
