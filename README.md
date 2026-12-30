# SchoolOS — School & Junior College Management ERP

Unified, multi-tenant, bilingual (English & Marathi) institutional ERP designed for **Parents' Association English School & Junior College, Satara, Maharashtra, India**.

## Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend:** NestJS 11 (Modular Monolith), REST API, Swagger OpenAPI (`/api/docs`), Helmet, Rate Limiting
- **Database:** PostgreSQL 16 via Prisma ORM (40+ normalized, tenant-scoped models)
- **Security:** JWT + server-side revocable refresh sessions, TOTP MFA, RBAC permissions, Parent↔Child / Teacher↔Class relationship guards, DPDP Act 2023 consent registry, immutable audit logs, HMAC-SHA256 payment verification & idempotency keys.

## Quick Start
```bash
# 1. Start PostgreSQL 16
docker compose -f infra/docker/docker-compose.yml up -d

# 2. Install, generate Prisma client, push schema, seed synthetic demo data
pnpm install
pnpm --filter @schoolos/types build
pnpm --filter @schoolos/api exec prisma generate
pnpm --filter @schoolos/api exec prisma db push
pnpm --filter @schoolos/api db:seed

# 3. Run API (port 4000) & Web (port 3000)
pnpm --filter @schoolos/api start   # or dev
pnpm --filter @schoolos/web start   # or dev

# 4. Run 18-workflow end-to-end verification + RBAC security tests
node tests/e2e/verify-workflows.mjs
```

## Synthetic Development Accounts (Password: `SchoolOS@2026`)
- `superadmin@schoolos.demo` — Super Admin (SaaS Multi-Tenant Console)
- `management@schoolos.demo` — School Management / Trustee
- `principal@schoolos.demo` — Principal
- `admin@schoolos.demo` — Administration ERP Officer
- `accounts@schoolos.demo` — Accounts & Fee Manager
- `teacher@schoolos.demo` — Class Teacher (Std VIII-A Math/Science)
- `parent@schoolos.demo` — Parent with 2 linked children (Rohan Std VIII & Ananya FYJC Science)
- `student@schoolos.demo` — Student (Std VIII)
- `student.jr@schoolos.demo` — Junior College Student (FYJC Science)

## Documentation
- [`AGENTS.md`](AGENTS.md)
- [`docs/COMPETITIVE_RESEARCH.md`](docs/COMPETITIVE_RESEARCH.md)
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)
- [`docs/SECURITY.md`](docs/SECURITY.md)
- [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md)
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- [`docs/USER_MANUAL.md`](docs/USER_MANUAL.md)
- [`docs/ROADMAP.md`](docs/ROADMAP.md)
- [`docs/DEVELOPMENT_LOG.md`](docs/DEVELOPMENT_LOG.md)
- [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md)
