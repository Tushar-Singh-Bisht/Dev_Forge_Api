# Operations & Runbook — DevForge

## 1. Health & Readiness Endpoints

| Endpoint | Purpose | Expected Response |
|---|---|---|
| `GET /api/v1/health/live` | Process liveness check | `200 OK` `{ status: "ok" }` |
| `GET /api/v1/health/ready` | Database connectivity check (`SELECT 1`) | `200 OK` or `503 Service Unavailable` |
| `GET /api/v1/metrics` | Request counts, 5xx errors, memory RSS, per-route avg/max latency | Prometheus text or JSON (`Accept: application/json`) |

---

## 2. Structured Logging & Correlation IDs

- Every request receives a unique `X-Request-Id` header (or preserves an incoming validated `X-Request-Id`).
- All logs emit single-line JSON with `timestamp`, `level`, `service`, `requestId`, `method`, `path`, `statusCode`, `durationMs`, and `userId`.
- Sensitive keys (`password`, `token`, `authorization`, `cookie`, `secret`) are automatically redacted as `[REDACTED]`.

---

## 3. Graceful Shutdown

`backend/src/server.ts` handles `SIGINT` and `SIGTERM`:
1. Stops accepting new HTTP connections via `server.close()`.
2. Clears rate-limiter cleanup intervals.
3. Drains and closes the database connection pool / SQLite handle.
4. Enforces a 10-second hard exit timeout if sockets stall.

---

## 4. Incident Playbooks

### Suspected Refresh Token Theft
- Refresh token reuse automatically triggers family revocation in `AuthService.refresh()`.
- Audit log records `auth.refresh_token_reuse_detected`.
- User or admin can trigger `POST /api/v1/auth/logout-all` to revoke every active session immediately.

### Database Backups (PostgreSQL)
- Schedule `pg_dump --format=custom --no-owner` snapshots before schema upgrades and retain encrypted offsite backups.
