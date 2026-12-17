# Security Model — DevForge

## 1. Authentication & Session Lifecycle

- **Password Storage:** Node `crypto.scrypt` (`N=16384, r=8, p=1`, 64-byte derived key, per-user 16-byte random salt) verified with `crypto.timingSafeEqual`.
- **Access Tokens:** Short-lived (`900s` default) `HS256` JWTs verified with explicit algorithm and issuer allowlists (`algorithms: ['HS256'], issuer: 'devforge-api'`).
- **Refresh Token Rotation & Reuse Detection:** Opaque 48-byte CSPRNG tokens stored only as SHA-256 digests in `refresh_tokens`. Replaying a previously rotated token immediately revokes the entire `family_id` and records `auth.refresh_token_reuse_detected` in `audit_logs`.
- **Password Change:** Requires verifying the current password and immediately revokes all active refresh token families.

---

## 2. Authorization & Tenant Isolation (IDOR Prevention)

Every user-owned resource (`diary_entries`, `goals`, `goal_milestones`, `xp_ledger`) enforces ownership in **both** the service layer and parameterized SQL queries (`WHERE id = ? AND user_id = ?`). Unowned or nonexistent resources consistently return `404 Not Found` to avoid leaking existence across tenants.

---

## 3. OWASP Protections Implemented

| Threat | Mitigation |
|---|---|
| **SQL Injection** | 100% parameterized queries (`?` / `$n`) across all repositories; sort column names whitelisted via `SORT_COLUMN_MAP`. |
| **XSS / Unsafe Links** | Strict `http://` / `https://` protocol validation via `URL` parser for diary `resources`, `githubUrl`, `linkedinUrl`, `avatarUrl` (`javascript:` / `data:` rejected); Helmet CSP headers (`script-src 'self'`). |
| **CSV Formula Injection** | `toSafeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'` before RFC 4180 quoting. |
| **Mass Assignment** | All request bodies parsed through strict Zod schemas before entering application services; `role`, `totalXp`, `level`, `userId` are never accepted from user input. |
| **Brute Force / API Abuse** | Sliding/fixed-window rate limiting: stricter limit on `/auth/*` (`20 req / 15m` default) and global limit (`300 req / 15m` default) with `Retry-After` headers. |
| **Secret Leakage** | `env.ts` fails startup in `production` if `JWT_ACCESS_SECRET` is weak/default; `StructuredLogger` redacts `password`, `token`, `authorization`, `cookie`, `secret` keys; `SafeUser` strips `passwordHash`. |
| **Payload DoS** | `express.json({ limit: '100kb' })` caps request body size. |
