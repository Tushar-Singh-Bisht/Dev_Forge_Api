# System Architecture — DevForge

## 1. Architectural Style: Modular Monolith with Clean Architecture

DevForge is architected as a **TypeScript Modular Monolith** structured around **Clean Architecture** and **Domain-Driven boundaries**:

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                            │
│         React 19 + TypeScript + Vite + Tailwind + Recharts           │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ HTTPS / JSON (REST /api/v1)
┌─────────────────────────────────▼────────────────────────────────────┐
│                       HTTP / Transport Layer                         │
│   Express 5 • Helmet • CORS • Rate Limiter • Correlation ID • Zod    │
│   Auth Middleware • RBAC • Error Normalizer • OpenAPI Spec           │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ DTOs / Commands / Queries
┌─────────────────────────────────▼────────────────────────────────────┐
│                        Application Layer                             │
│   Use-Case Services: AuthService, DiaryService, GoalService,         │
│   AnalyticsService, ProfileService, ExportService                    │
└──────────────┬──────────────────────────────────┬────────────────────┘
               │ Pure Domain Logic                │ Repository Ports
┌──────────────▼──────────────┐    ┌──────────────▼────────────────────┐
│        Domain Layer         │    │       Infrastructure Layer          │
│ • XP & Level Calculator     │    │ • SqliteClient (node:sqlite)      │
│ • Streak Engine             │    │ • PostgresClient (pg pool)        │
│ • Goal State Rules          │    │ • Versioned SQL Migrations        │
│ • Domain Errors & Entities  │    │ • Repositories (User, Diary,      │
│   (Zero framework imports)  │    │   Goal, XpLedger, Audit, Token)   │
└─────────────────────────────┘    │ • Scrypt Hasher & JWT Provider    │
                                   │ • Structured Logger & Metrics     │
                                   └───────────────────────────────────┘
```

### Why Modular Monolith (and Not Microservices)?
- **Single bounded product context:** Users, Diary Entries, Goals, XP, Streaks, and Analytics are tightly coupled around transactional consistency (e.g., creating a diary entry must atomically update XP and streak state).
- **Zero distributed-systems overhead:** No network hops, distributed saga failures, or operational sprawl at current scale.
- **Clear extraction seams:** Every module communicates through explicit service/repository interfaces, allowing Analytics or Notifications to be extracted later without rewriting domain logic.

---

## 2. Layer Responsibilities & Dependency Rule

Dependencies strictly point **inward**:

1. **Domain Layer (`backend/src/domain/`)**
   - Pure TypeScript entities, value objects, domain policies (`xpPolicy.ts`, `streakPolicy.ts`, `levelPolicy.ts`), and domain error classes (`DomainError`, `NotFoundError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`, `ValidationError`).
   - **Zero external dependencies** (no Express, no SQL drivers, no `process.env`).
   - 100% deterministically unit-testable in milliseconds.

2. **Application Layer (`backend/src/application/`)**
   - Orchestrates business use cases (`AuthService`, `DiaryService`, `GoalService`, `AnalyticsService`, `ProfileService`).
   - Owns transaction boundaries (`db.transaction(...)`), authorization ownership checks (`entry.userId === actorId`), audit event emission, and DTO mapping.
   - Depends only on **Domain** and **Repository/Security Ports** (TypeScript interfaces).

3. **Infrastructure Layer (`backend/src/infrastructure/`)**
   - Implements persistence (`SqliteDatabase`, `PostgresDatabase`, SQL migrations, concrete repositories), cryptography (`ScryptPasswordHasher`, `JwtTokenService`), structured JSON logging, in-memory sliding-window rate limiter, and operational metrics registry.

4. **Interfaces / HTTP Transport Layer (`backend/src/interfaces/http/`)**
   - Express routers, Zod request validation middleware, JWT bearer authentication middleware, correlation-ID injection, security headers, centralized error mapper (RFC 7807-inspired JSON envelope), health/readiness probes, and OpenAPI/Swagger documentation endpoint.

5. **Frontend (`frontend/src/`)**
   - Feature-organized React SPA (`pages/`, `components/`, `context/`, `api/`, `hooks/`, `types/`).
   - Typed Axios client with automatic single-flight token refresh interceptor on `401 Unauthorized` (preventing concurrent refresh storms).

---

## 3. Directory Blueprint

```
Dev_Forge_Api/
├── backend/
│   ├── src/
│   │   ├── config/               # Typed env config & validation (Zod)
│   │   ├── domain/               # Pure entities, policies (XP, streaks), errors
│   │   ├── application/          # Ports (interfaces) & use-case services
│   │   ├── infrastructure/       # DB clients (SQLite/Postgres), migrations, repos, crypto, logger
│   │   ├── interfaces/http/      # Express app, middleware, controllers, validators, OpenAPI
│   │   ├── container.ts          # Composition root (wires dependencies)
│   │   └── server.ts             # Entrypoint with graceful shutdown
│   ├── tests/
│   │   ├── unit/                 # Domain policies & service unit tests
│   │   └── integration/          # Full HTTP + SQLite :memory: API & security tests
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── api/                  # Axios instance, refresh queue, domain API clients
│   │   ├── components/           # Design system primitives, charts, modals, layout
│   │   ├── context/              # AuthContext, ThemeContext, ToastContext
│   │   ├── pages/                # Landing, Login, Register, Dashboard, Diary, Goals, Analytics, Profile
│   │   ├── types/                # Shared frontend TypeScript contracts
│   │   └── test/                 # Component & interaction tests
│   ├── package.json
│   └── tsconfig.json
├── docs/                         # Architecture, audit, DB, API, security, interview docs
├── .github/workflows/            # CI pipeline (lint, typecheck, test, build)
├── Dockerfile                    # Multi-stage non-root production build
├── docker-compose.yml            # PostgreSQL + Backend API + Frontend Nginx
└── .env.example                  # Documented environment template
```
