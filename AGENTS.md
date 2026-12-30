# AGENTS.md — SchoolOS Engineering Guide

## Project Identity
- **Internal Product Name:** `SchoolOS` (white-label configurable via `institutions` table & branding settings)
- **Target Institution:** Parents' Association English School & Junior College, Satara, Maharashtra, India (`166/6, Radhika Nagar, Shahunagar, Satara 415002`)
- **Scope:** Nursery–Kindergarten, Primary/Secondary (Std I–X), Junior College (Std XI–XII / FYJC & SYJC Science & configurable streams).
- **Languages:** English (`en`) and Marathi (`mr`) with decoupled translation JSON files.

## Engineering Rules
1. **Real functionality only.** Every button, form, filter, export, and action must call a real API backed by PostgreSQL via Prisma.
2. **Backend-enforced security.** Never rely on hiding frontend controls. Every API endpoint enforces JWT auth, institution-level tenant scoping (`institutionId`), RBAC permissions, and relationship checks (parent↔child, teacher↔class/subject).
3. **Financial integrity.** Never silently delete completed payments/receipts. Use immutable references, server-side idempotency keys, server-verified webhook/callback simulation clearly marked `TEST_MODE` in dev, and traceable refund/adjustment workflows.
4. **No duplicate attendance.** Unique constraint on `(institutionId, attendanceSessionId, studentId)` and session uniqueness on `(divisionId, date, sessionType, subjectId)`. All corrections create an `AuditLog` entry.
5. **Children's data privacy (DPDP Act 2023 & DPDP Rules 2025).** Model verifiable parental consent records, purpose scoping, zero public PII exposure, strict bulk export permissions, and audit logging of sensitive reads/writes.
6. **Synthetic seed data only.** All seeded student/parent/staff accounts are clearly synthetic (`@schoolos.demo` / dummy phone numbers). Never fabricate real credentials or payment keys.
7. **Living docs.** Update `docs/DEVELOPMENT_LOG.md`, `docs/KNOWN_ISSUES.md`, and `docs/ROADMAP.md` after every milestone.
8. **Verification before claims.** Run build, typecheck, unit/integration tests, and end-to-end API/UI checks before reporting any workflow complete.

## Repository Layout
```
apps/
  api/          NestJS + TypeScript + Prisma + PostgreSQL REST API (+ Swagger OpenAPI)
  web/          Next.js (App Router) + React + TypeScript + Tailwind CSS + Lucide icons
packages/
  types/        Shared TypeScript domain types & API DTO contracts
  validation/   Shared Zod validation schemas
  config/       Shared ESLint/TS/app constants
infra/
  docker/       docker-compose.yml for PostgreSQL 16 (and optional S3/MinIO & Mailpit)
  deployment/   Deployment manifests & env templates
  backups/      Backup & restore scripts
docs/           Living architecture, research, schema, security, roadmap & logs
tests/          Unit, integration & e2e test suites
```

## Session Checklist
Before starting work:
1. Read `AGENTS.md`.
2. Read the latest entries in `docs/DEVELOPMENT_LOG.md` and `docs/KNOWN_ISSUES.md`.
3. Verify Postgres is running (`docker ps`) and inspect existing modules before modifying them.

After completing a milestone:
1. Run `pnpm build`, backend tests, and workflow verification scripts.
2. Update `docs/DEVELOPMENT_LOG.md`, `docs/ROADMAP.md`, and `docs/KNOWN_ISSUES.md`.
3. Commit stable changes with a clear message.
