# Implementation Roadmap — DevForge

This roadmap translates the repository audit into concrete, verifiable engineering milestones.

---

## Phase 1 — Discovery & Architecture Foundations
- [x] Inspect entire repository (`README.md`, `.gitignore`, root files, local runtime capabilities).
- [x] Author `docs/PROJECT_AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_ROADMAP.md`, `docs/TECHNICAL_DECISIONS.md`.

## Phase 2 — Backend Core & Persistence
- [x] Initialize `backend/` TypeScript project (`tsconfig.json`, `eslint`, `vitest`, `package.json`).
- [x] Implement Zod-validated environment configuration (`src/config/env.ts`).
- [x] Implement Database abstraction (`DatabaseClient`) supporting SQLite (`node:sqlite`) and PostgreSQL (`pg`).
- [x] Author idempotent versioned SQL migrations (`001_initial_schema.ts`).
- [x] Implement repositories with strict parameterized queries, soft deletes, pagination, and transaction support.

## Phase 3 — Domain Logic & Application Services
- [x] Implement pure domain policies (`xpPolicy.ts`, `streakPolicy.ts`).
- [x] Implement `AuthService` (register, login, `scrypt`, JWT + rotating refresh tokens with reuse detection, password change, logout-all).
- [x] Implement `DiaryService` (CRUD, idempotency keys, search/filter/sort/pagination, atomic XP & streak sync).
- [x] Implement `GoalService` (CRUD, milestones, progress sync, +50 XP completion bonus).
- [x] Implement `AnalyticsService` (dashboard summary, time series, language/difficulty/mood breakdowns, 365-day heatmap).
- [x] Implement `ProfileService` (profile updates, JSON/CSV export with formula-injection protection, audit logs).

## Phase 4 — HTTP API, Security & Observability
- [x] Configure Express app with Helmet, strict CORS, body size cap (`100kb`), correlation IDs, structured JSON logger, metrics registry.
- [x] Implement rate limiters (`/auth/*` stricter than global).
- [x] Implement Zod validation, standardized error envelope, OpenAPI 3.1 spec + `/docs`, and `/health/live`, `/health/ready`, `/metrics`.

## Phase 5 — World-Class SaaS Frontend
- [x] Initialize `frontend/` React + TypeScript + Vite + Tailwind CSS + Recharts + Lucide Icons.
- [x] Build design system primitives (`Button`, `Input`, `Select`, `Textarea`, `Card`, `Badge`, `Modal`, `ConfirmDialog`, `Skeleton`, `EmptyState`, `Toast`).
- [x] Build public pages (Landing, Login, Register) and authenticated workspace (Dashboard, Learning Diary + Focus Timer, Goals & Milestones, Analytics + 365-day Heatmap, Profile & Security).
- [x] Add route-level `React.lazy` code splitting and Axios single-flight token refresh.

## Phase 6 — Automated Verification & QA
- [x] Backend unit tests (`xpAndStreakPolicies.test.ts`, `securityAndConfig.test.ts`).
- [x] Backend integration tests (`api.test.ts` covering endpoints, token reuse detection, IDOR, XSS URL rejection, CSV formula protection, rate limiting).
- [x] Frontend component tests (`AppComponents.test.tsx`).

## Phase 7 — DevOps, CI/CD & Interview Documentation
- [x] Create `.env.example`, `Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`.
- [x] Author `README.md`, `DEPLOYMENT.md`, `OPERATIONS.md`, `INTERVIEW_GUIDE.md`, `SYSTEM_DESIGN.md`, `DATABASE_DESIGN.md`, `API_DESIGN.md`, `SECURITY_MODEL.md`, `SCALABILITY.md`, `TRADE_OFFS.md`, `PRODUCTION_READINESS_REPORT.md`.
