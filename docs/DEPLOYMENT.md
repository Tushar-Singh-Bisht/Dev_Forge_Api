# Deployment Guide — DevForge

## 1. Deployment Modes

DevForge supports two clean deployment modes:
1. **Containerized Stack (Recommended for Production):** PostgreSQL 16 + Non-root Node.js API + Unprivileged Nginx SPA (`docker-compose.yml`).
2. **Local Single-Node / Zero-Dependency Mode:** Built-in Node.js SQLite (`DB_CLIENT=sqlite`) + Vite dev server or built static bundle.

---

## 2. Production Prerequisites

- Docker Engine & Docker Compose v2 (or any OCI-compatible container runtime + managed PostgreSQL 15/16)
- TLS termination reverse proxy (Caddy, Nginx, ALB, or Cloudflare) in front of the containers
- Strong `JWT_ACCESS_SECRET` (>= 32 random bytes, e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)

---

## 3. Environment Configuration

Copy `.env.example` and configure production values:
- `NODE_ENV=production`
- `DB_CLIENT=postgres`
- `DATABASE_URL=postgres://<user>:<password>@<host>:5432/<db>`
- `JWT_ACCESS_SECRET=<random-64-char-hex>`
- `COOKIE_SECURE=true` (when served over HTTPS)
- `CORS_ORIGINS=https://app.yourdomain.com`

Startup config validation (`backend/src/config/env.ts`) **fails fast** if `NODE_ENV=production` detects a weak/default `JWT_ACCESS_SECRET` or missing `DATABASE_URL`.

---

## 4. Database Migration Strategy

Migrations (`backend/src/infrastructure/database/migrator.ts`) are idempotent and tracked via `schema_migrations`:
- Automatically applied safely inside transactions at container startup, or explicitly via:
  ```bash
  npm --prefix backend run migrate
  ```

---

## 5. Running with Docker Compose

```bash
JWT_ACCESS_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))") \
  docker compose up --build -d
```

- Web UI: `http://localhost:8080`
- Backend API: `http://localhost:4000/api/v1`
- Readiness probe: `http://localhost:4000/api/v1/health/ready`
