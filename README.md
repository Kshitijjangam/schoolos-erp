# SchoolOS — 3-Portal School & Junior College Management ERP

**Live Interactive 3-Portal Demo (GitHub Pages):** https://kshitijjangam.github.io/schoolos-erp/

Unified, multi-tenant, bilingual (English & Marathi) institutional ERP designed for **Parents' Association English School & Junior College, Satara, Maharashtra, India**.

## Three Distinct Workspaces (One Shared Backend)
1. **Portal Hub (`/`)** — Switcher linking all three sides.
2. **Side 1 — Family & Campus Portal (`/family`)**
   - For **Parents, Guardians, School Students & FYJC/SYJC Junior College learners**.
   - Features Parent/Student mode toggle, multi-child sibling switcher, daily attendance & leave requests, homework, published exam results & remarks, Junior College practical batches/lab journals/HSC eligibility, `TEST_MODE` HMAC-verified fee checkout & immutable receipts, messaging, and DPDP consent tracking.
3. **Side 2 — Faculty & College Operations Desk (`/staff`)**
   - For **Teachers, Admin Staff, Accounts Department, Principal & Management**.
   - Unified command center connecting `/teacher` (duplicate-proof attendance register + correction audit, homework, marks entry), `/admin` (students, M:N guardians, CSV export, admissions, classes, exams publishing, library, transport, inventory, certificates, DPDP privacy, audit logs), `/accounts` (fee structures, demands, reconciliation, receipts), `/management` (live Recharts KPI analytics), `/messages`, and `/ai-assistant` (human-in-the-loop drafts).
4. **Side 3 — Developer & Super Admin Console (`/dev`)**
   - For **Developers, Platform Ops & SaaS Super Admins** (`SUPER_ADMIN`-gated).
   - Live PostgreSQL latency & runtime telemetry, 21 real table row counts, SaaS tenant onboarding, 8-role × 39-permission RBAC matrix, active session revoker, audit stream, payment/notification event logs, and REST/OpenAPI endpoint explorer (`/api/docs`).

## Tech Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend:** NestJS 11 (Modular Monolith), REST API, Swagger OpenAPI (`/api/docs`), Helmet, Rate Limiting
- **Database:** PostgreSQL 16 via Prisma ORM (40+ normalized, tenant-scoped models)
- **Security:** JWT + revocable refresh sessions, TOTP MFA, RBAC permissions, Parent↔Child / Teacher↔Class relationship guards, DPDP Act 2023 consent registry, immutable audit logs, HMAC-SHA256 payment verification & idempotency keys.

## Run Locally on Your Computer (Chrome)
```bash
# 1. Start PostgreSQL 16 (requires Docker Desktop / Docker Engine)
docker compose -f infra/docker/docker-compose.yml up -d

# 2. Configure API environment (edit secrets for production!)
cp .env.example apps/api/.env

# 3. Install dependencies, build shared types, push Prisma schema, seed synthetic data
pnpm install
pnpm --filter @schoolos/types build
pnpm --filter @schoolos/api exec prisma generate
pnpm --filter @schoolos/api exec prisma db push
pnpm --filter @schoolos/api db:seed

# 4. Run API & Web (two terminals)
pnpm --filter @schoolos/api dev    # http://localhost:4000 (Swagger: /api/docs)
pnpm --filter @schoolos/web dev    # http://localhost:3000

# 5. (Optional) Run the 18-workflow E2E + RBAC security suite
node tests/e2e/verify-workflows.mjs
```

> **Note:** `apps/web/.env.local` is gitignored. Create it locally with:
> ```env
> NEXT_PUBLIC_API_URL=/api/v1
> NEXT_PUBLIC_APP_NAME=SchoolOS
> API_INTERNAL_URL=http://127.0.0.1:4000
> ```
> Next.js automatically proxies `/api/v1/*` and `/api/docs` to port `4000` (same-origin, zero CORS setup needed).

## Synthetic Development Accounts (Password: `SchoolOS@2026`)
- `parent@schoolos.demo` — Parent (2 linked wards: Rohan Std VIII & Ananya FYJC Science)
- `student.jr@schoolos.demo` — Junior College Student (FYJC Science)
- `student@schoolos.demo` — School Student (Std VIII)
- `teacher@schoolos.demo` — Class Teacher (Std VIII-A Math/Science)
- `admin@schoolos.demo` — Administration ERP Officer
- `accounts@schoolos.demo` — Accounts & Fee Manager
- `principal@schoolos.demo` — Principal
- `management@schoolos.demo` — School Management / Trustee
- `superadmin@schoolos.demo` — Super Admin (Developer Console)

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
