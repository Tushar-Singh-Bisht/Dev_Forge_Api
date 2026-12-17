# DevForge

> A production-grade developer productivity and learning-telemetry platform for tracking coding sessions, hours, streaks, XP levels, milestone-driven goals, and engineering growth analytics.

---

## 1. Overview & Problem Statement

Programmers often track daily learning across scattered markdown notes, spreadsheets, and timers without visibility into long-term consistency or skill distribution. **DevForge** unifies structured journaling, focus time tracking, goal milestones, gamified XP/streaks, and visual analytics into a cohesive full-stack platform backed by transactional integrity and production security controls.

---

## 2. Key Capabilities & Features

- **Authentication & Session Security:** Registration, login, `crypto.scrypt` salted password hashing, short-lived `HS256` JWT access tokens, rotating opaque refresh tokens with **token-family reuse detection**, session revocation (`logout-all`), and password changes.
- **Learning Diary:** Full CRUD with keyword search, filters (language, difficulty, mood, tags, linked goal), sorting, pagination, soft deletes, `Idempotency-Key` retry protection, and `http://`/`https://` resource URL validation.
- **Focus Session Timer:** Persistent stopwatch widget in the Diary workspace that captures session duration and pre-fills coding hours into a new entry.
- **Deterministic Streak & XP Ledger Engine:**
  - Difficulty XP tiers: **Easy = 10 XP**, **Medium = 20 XP**, **Hard = 40 XP**, plus **+50 XP** one-time bonus on goal completion.
  - Immutable `xp_ledger` and transactional streak recalculation prevent stat drift across edits, backdates, and deletions.
- **Goals & Milestones:** Priority/category tracking, deadlines, interactive milestone checklists with automatic progress sync, and aggregated logged hours from linked diary entries.
- **Dashboard & Analytics:** 14-day coding velocity chart, timeframe analytics (`7d`, `30d`, `90d`, `1y`), language & difficulty breakdowns, mood insights, and a **365-day activity heatmap**.
- **Profile, Audit Trail & Data Export:** Developer profile settings, security audit log viewer, and 1-click **JSON** and formula-injection-safe **CSV** exports.
- **Observability & API Docs:** Liveness (`/api/v1/health/live`), readiness (`/api/v1/health/ready`), Prometheus/JSON metrics (`/api/v1/metrics`), correlation IDs (`X-Request-Id`), structured JSON logs with secret redaction, and OpenAPI 3.1 docs (`/api/v1/docs`).

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS, React Router v6, Axios, Recharts, Lucide Icons |
| **Backend** | Node.js 24+/26, Express 4, TypeScript (strict), Zod, Helmet, CORS |
| **Database** | Dual dialect adapter: **SQLite (`node:sqlite`)** for zero-dependency local dev & `:memory:` tests; **PostgreSQL 16 (`pg`)** for production |
| **Testing & Quality** | Vitest, Supertest, React Testing Library, ESLint, Prettier |
| **DevOps** | Multi-stage non-root Dockerfiles, Docker Compose, Nginx, GitHub Actions CI |

---

## 4. Architecture Overview

DevForge follows a **Clean Architecture Modular Monolith** with strict inward dependencies:

```
┌──────────────────────────────────────────────────────────────────────┐
│                   React SPA (frontend/src/)                          │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ REST /api/v1 (JSON + Bearer JWT)
┌─────────────────────────────────▼────────────────────────────────────┐
│        HTTP Transport (backend/src/interfaces/http/)                 │
│  Helmet • CORS • Rate Limiter • Correlation ID • Zod • Error Mapper  │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │
┌─────────────────────────────────▼────────────────────────────────────┐
│        Application Services (backend/src/application/services/)      │
│  AuthService • DiaryService • GoalService • AnalyticsService         │
└──────────────┬──────────────────────────────────┬────────────────────┘
               │                                  │
┌──────────────▼──────────────┐    ┌──────────────▼────────────────────┐
│ Domain Policies & Entities  │    │ Infrastructure (DB, Repos, Auth)  │
│ (Zero external imports)     │    │ SqliteDatabase / PostgresDatabase │
└─────────────────────────────┘    └───────────────────────────────────┘
```

See [docs/ARCHITECTURE.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/ARCHITECTURE.md) and [docs/SYSTEM_DESIGN.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/SYSTEM_DESIGN.md) for detailed diagrams and request flows.

---

## 5. Directory Structure

```
Dev_Forge_Api/
├── backend/
│   ├── src/
│   │   ├── config/                # Zod environment validation
│   │   ├── domain/                # Entities, errors, XP & streak policies
│   │   ├── application/           # Repository/security ports & use-case services
│   │   ├── infrastructure/        # SQLite/Postgres clients, migrations, repos, scrypt/JWT, logger, metrics
│   │   ├── interfaces/http/       # Express app, middleware, Zod schemas, routes, OpenAPI
│   │   ├── container.ts           # Dependency injection composition root
│   │   └── server.ts              # HTTP entrypoint with graceful shutdown
│   └── tests/                     # Unit & Supertest API integration suites
├── frontend/
│   ├── src/
│   │   ├── api/                   # Axios client with single-flight token refresh
│   │   ├── components/            # Design system primitives, modals, timer, layout shell
│   │   ├── context/               # AuthContext, ThemeContext, ToastContext
│   │   ├── pages/                 # Landing, Login, Register, Dashboard, Diary, Goals, Analytics, Profile
│   │   ├── types/                 # Shared TypeScript API contracts
│   │   └── test/                  # Component tests
│   ├── Dockerfile
│   └── nginx.conf
├── docs/                          # Audit, architecture, DB, API, security, interview & readiness docs
├── .github/workflows/ci.yml       # Automated CI verification pipeline
├── Dockerfile                     # Backend multi-stage non-root production image
├── docker-compose.yml             # PostgreSQL 16 + Backend API + Frontend Nginx
└── .env.example                   # Documented environment variable template
```

---

## 6. Prerequisites & Local Installation

- **Node.js** `>= 24.0.0` (verified on `v26.15.0`) — required for unflagged `node:sqlite` in local zero-dependency mode
- **npm** `>= 10`
- Optional: **Docker & Docker Compose** for containerized PostgreSQL deployment

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure environment
cp .env.example .env

# 3. Run database migrations & optional demo seed data
npm --prefix backend run migrate
npm --prefix backend run seed
```

---

## 7. Environment Configuration

All settings are documented in [.env.example](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/.env.example):
- `DB_CLIENT`: `sqlite` (local default) or `postgres` (production)
- `SQLITE_PATH`: file path for SQLite database (e.g. `./data/devforge.db`)
- `DATABASE_URL`: PostgreSQL connection string when `DB_CLIENT=postgres`
- `JWT_ACCESS_SECRET`: signing key (enforced `>= 32` chars and non-default in `production`)
- `CORS_ORIGINS`: comma-separated allowed frontend origins

---

## 8. Running the Application

Start backend (`:4000`) and frontend (`:5173`) in separate terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

If you ran `npm --prefix backend run seed`, you can sign in with `demo@devforge.dev` / `DevForge123!`, or register a fresh account directly in the UI.

- Frontend UI: `http://localhost:5173`
- API Reference: `http://localhost:4000/api/v1/docs`
- OpenAPI JSON: `http://localhost:4000/api/v1/docs/openapi.json`

---

## 9. API & Database Documentation

- Full REST contract: [docs/API_DESIGN.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/API_DESIGN.md)
- Schema, foreign keys, and indexes: [docs/DATABASE_DESIGN.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/DATABASE_DESIGN.md)
- Versioned SQL migration: [001_initial_schema.ts](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/backend/src/infrastructure/database/migrations/001_initial_schema.ts)

---

## 10. Testing & Quality Checks

```bash
# Run all tests, typechecks, lint, and production builds
npm test
npm run typecheck
npm run lint
npm run build
```

---

## 11. Docker & Production Deployment

```bash
docker compose up --build -d
```

See [docs/DEPLOYMENT.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/DEPLOYMENT.md) and [docs/OPERATIONS.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/OPERATIONS.md) for production secrets, readiness probes, logging, and backup guidance.

---

## 12. Security & Performance Highlights

- **Security:** `scrypt` password hashing, refresh token family reuse detection, strict Zod schemas, parameterized SQL, IDOR tenant isolation, `http://`/`https://` URL enforcement, CSV formula-injection neutralization, Helmet CSP, and rate limiting. See [docs/SECURITY_MODEL.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/SECURITY_MODEL.md).
- **Performance:** Composite SQL indexes, N+1-free milestone batching, SQLite WAL mode, and route-level React code-splitting. See [docs/SCALABILITY.md](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/SCALABILITY.md).

---

## 13. Known Limitations & Future Roadmap

- Rate limiting and metrics currently use in-memory stores scoped per Node process (designed to be swapped for Redis in multi-instance horizontal deployments).
- Legacy root editor backup files (`Setting_JSON.txt`, `Setting_JSON_New.txt`) from the initial commit were preserved untouched to avoid destructive loss.
- Planned enhancements: Redis distributed rate-limit/cache adapter, server-side SQL rollup caching for 100k+ entry accounts, and background email/webhook digests.

---

## 14. Documentation Index

- [Project Audit](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/PROJECT_AUDIT.md)
- [Architecture](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/ARCHITECTURE.md)
- [Implementation Roadmap](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/IMPLEMENTATION_ROADMAP.md)
- [Technical Decisions (ADRs)](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/TECHNICAL_DECISIONS.md)
- [Interview Guide](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/INTERVIEW_GUIDE.md)
- [Trade-offs](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/TRADE_OFFS.md)
- [Production Readiness Report](file:///c:/Users/tusha/Desktop/Dev_Forge_Api/docs/PRODUCTION_READINESS_REPORT.md)

## 15. Contributing & License

Contributions should include tests, pass `npm run typecheck && npm run lint && npm test`, and preserve layer boundaries. License: MIT (see repository license terms if added for distribution).
