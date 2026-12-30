# Security & Privacy Architecture — SchoolOS

## 1. Threat Model & Children's Data Mandate
SchoolOS processes personal, academic, health/emergency, and financial data of minors (`< 18` years). It is designed to align with India's **Digital Personal Data Protection (DPDP) Act, 2023** and **DPDP Rules, 2025** (Section 9 & Rule 10 verifiable parental consent, purpose limitation, withdrawal, security safeguards, and breach auditability).

## 2. Authentication & Session Security
- Passwords hashed with **Argon2 / bcrypt** (cost factor 12 in bcryptjs/node-compatible runtime so deployments are rock-solid).
- Short-lived signed **JWT access tokens** (`15m–1h` configurable) paired with opaque **server-stored refresh sessions** (`sessions` table with token hash, user agent, IP, expiry, and explicit revocation).
- **MFA (TOTP)** supported for privileged roles (`SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, `MANAGEMENT`, `ACCOUNTS`).
- Account lockout / rate-limiting via `@nestjs/throttler` on login & sensitive endpoints.
- Secure HTTP headers (`helmet`), strict CORS allowlist, input validation via Zod / `class-validator`.

## 3. Authorization & Tenant Isolation
- Every query filters explicitly by `institutionId` derived from the verified JWT/session (never trusting a raw client body `institutionId` unless `SUPER_ADMIN`).
- Every endpoint checks backend RBAC permissions via `@RequirePermissions(...)`.
- Object-level authorization enforces:
  - Parents can only view/pay/message for linked children in `parent_students`.
  - Students can only view/submit their own records.
  - Teachers can only access divisions/subjects in `teacher_assignments` (except where principal/admin permissions apply).
- Bulk CSV/report exports require explicit `reports.export` / `students.export` permission and are logged in `audit_logs`.

## 4. Input, Injection, XSS, CSRF & Upload Protections
- Prisma parameterized queries prevent SQL injection.
- Strict DTO whitelisting (`whitelist: true, forbidNonWhitelisted: true`) rejects mass-assignment.
- React JSX escaping + sanitized content rendering prevents XSS.
- Bearer-token API design eliminates classic ambient-cookie CSRF; cookies (if used) require `HttpOnly`, `SameSite=Lax/Strict`, `Secure` in production.
- File uploads validate MIME type, extension allowlist, max file size, store under random UUID names outside web root (S3-compatible adapter in production), and issue short-lived signed download tokens/URLs checked against tenant & relationship authorization.

## 5. Financial & Audit Integrity
- `payments` and `receipts` are **append-only / immutable** via standard APIs (zero `DELETE` endpoints).
- Server computes authoritative amounts due from `student_fee_ledgers` — never trusting client-supplied amounts.
- Webhook/callback verification uses HMAC signature checking (Razorpay-compatible pattern) + idempotency key deduplication.
- Sensitive operations write an append-only `audit_logs` record capturing `actorId`, `institutionId`, `action`, `entityType`, `entityId`, `beforeJson`, `afterJson`, `ipAddress`, and `timestamp`.

## 6. AI Safety Boundaries
- AI endpoints are strictly **advisory & draft-only**.
- No AI route has write access to `marks`, `payments`, `student_fee_ledgers`, `receipts`, `refunds`, or disciplinary records.
- Every AI output is stored in `ai_drafts` with `status: 'DRAFT'` and must be explicitly reviewed/approved by an authorized human before publication.
