# API Design — DevForge (`/api/v1`)

All endpoints are mounted at `/api/v1` (with `/api` compatibility alias). OpenAPI 3.1 JSON is served dynamically at `GET /api/v1/docs/openapi.json` and human-readable docs at `GET /api/v1/docs`.

---

## 1. Conventions

- **Authentication:** `Authorization: Bearer <accessToken>` header (`JWT HS256`, 15m TTL).
- **Idempotency:** `POST /api/v1/diary` supports `Idempotency-Key` header or `idempotencyKey` body field (`201` on first create, `200` with `deduplicated: true` on replay).
- **Standardized Error Envelope:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Request validation failed",
      "details": [{ "field": "codingHours", "issue": "Coding hours must be greater than 0" }],
      "requestId": "9f6b4b3e-..."
    }
  }
  ```

---

## 2. Endpoint Catalog

### Observability & Docs
- `GET /api/v1/health/live` — Liveness probe (`200`)
- `GET /api/v1/health/ready` — Readiness probe verifying DB (`200` / `503`)
- `GET /api/v1/metrics` — Prometheus text or JSON runtime metrics (`200`)
- `GET /api/v1/docs` & `GET /api/v1/docs/openapi.json` — API reference

### Authentication (`/auth`)
- `POST /api/v1/auth/register` (`201`, `400`, `409`, `429`)
- `POST /api/v1/auth/login` (`200`, `401`, `429`)
- `POST /api/v1/auth/refresh` (`200`, `401`, `429`) — Rotates refresh token; revokes family on reuse
- `POST /api/v1/auth/logout` (`204`) — Revokes current token family
- `POST /api/v1/auth/logout-all` (`204`, Auth required) — Revokes all user sessions
- `POST /api/v1/auth/change-password` (`204`, Auth required) — Verifies current password, updates hash, revokes sessions
- `GET /api/v1/auth/me` (`200`, Auth required)

### Learning Diary (`/diary`)
- `POST /api/v1/diary` (`201` / `200`)
- `GET /api/v1/diary` (`200`) — Query params: `search`, `language`, `difficulty`, `mood`, `tag`, `goalId`, `fromDate`, `toDate`, `sortBy`, `sortOrder`, `page`, `limit`
- `GET /api/v1/diary/:id` (`200`, `404`)
- `PUT /api/v1/diary/:id` (`200`, `404`)
- `DELETE /api/v1/diary/:id` (`200`, `404`)

### Goals & Milestones (`/goals`)
- `POST /api/v1/goals` (`201`)
- `GET /api/v1/goals` (`200`) — Optional `status`, `priority`
- `GET /api/v1/goals/:id` (`200`, `404`)
- `PUT /api/v1/goals/:id` (`200`, `404`)
- `DELETE /api/v1/goals/:id` (`204`, `404`)
- `POST /api/v1/goals/:id/milestones` (`201`, `404`)
- `PATCH /api/v1/goals/:id/milestones/:milestoneId` (`200`, `404`)
- `DELETE /api/v1/goals/:id/milestones/:milestoneId` (`200`, `404`)

### Dashboard, Analytics & Profile
- `GET /api/v1/dashboard` (`200`)
- `GET /api/v1/analytics?range=7d|30d|90d|1y` (`200`) (alias: `GET /api/v1/stats`)
- `GET /api/v1/profile` (`200`)
- `PUT /api/v1/profile` (`200`)
- `GET /api/v1/profile/export?format=json|csv` (`200`)
