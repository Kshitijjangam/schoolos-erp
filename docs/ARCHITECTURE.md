# Architecture — SchoolOS

## 1. Architectural Style
**Modular Monolith** (single unified NestJS API + single Next.js multi-portal web app + PostgreSQL 16 via Prisma ORM), designed for SaaS multi-tenancy via `institutionId` isolation on every tenant-owned table.

We intentionally avoid premature microservices to keep transactional integrity (e.g., attendance + notification trigger, payment verification + ledger update + receipt generation) atomic, simple to operate, and easy to audit.

## 2. System Topology
```mermaid
flowchart LR
  subgraph Clients["Role-Based Portals (Next.js App Router)"]
    Parent["Parent Portal (Mobile-First)"]
    Student["Student & Jr. College Portal"]
    Teacher["Teacher Portal"]
    Admin["Administration ERP"]
    Accounts["Accounts & Finance"]
    Mgmt["Principal & Management"]
    Super["Super Admin (SaaS)"]
  end

  subgraph API["Unified Backend (NestJS Modular Monolith)"]
    Auth["Auth / JWT / MFA / Sessions"]
    RBAC["RBAC + Tenant + Relationship Guards"]
    Core["Core Modules (SIS, Academics, Attendance, Exams, Finance, Comms, Ops, AI)"]
    Audit["Immutable Audit Logger"]
    Notif["Notification Dispatcher (In-App / Email / SMS / Push / WhatsApp Stub)"]
    Swagger["OpenAPI / Swagger (/api/docs)"]
  end

  subgraph Data["Persistence & Integrations"]
    PG[("PostgreSQL 16 + Prisma")]
    S3[("S3-Compatible Storage (Local Dev Driver / MinIO)")]
    PGW["Payment Gateway Adapter (Test Mode / Razorpay Ready)"]
  end

  Clients -->|"HTTPS / REST + Bearer JWT"| Auth
  Auth --> RBAC --> Core
  Core --> PG
  Core --> Audit --> PG
  Core --> Notif --> PG
  Core --> S3
  Core --> PGW
```

## 3. Monorepo Layout
- `apps/api`: NestJS 11 REST API, Prisma ORM, Swagger OpenAPI (`/api/docs`), JWT + refresh sessions, TOTP MFA for privileged accounts, Vitest/Jest tests.
- `apps/web`: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, accessible component system (shadcn/ui conventions with Radix-compatible primitives & Lucide icons), English (`en`) & Marathi (`mr`) i18n context.
- `packages/types`: Shared TypeScript enums, DTO interfaces, permission keys, and API response envelopes.
- `packages/validation`: Shared Zod schemas used across backend and frontend forms.
- `packages/config`: Shared constants, institutional branding defaults, grading presets.
- `infra/docker`: Local PostgreSQL 16 Docker Compose setup.
- `infra/backups`: `pg_dump` / restore scripts with retention guidance.

## 4. Multi-Role Portal Routing
All portals share one authenticated Next.js shell with dynamic sidebar/navigation driven by the user's backend-verified role and permissions:
- `/login` — Unified authentication (+ optional MFA step for privileged roles).
- `/dashboard` — Smart role-aware home (redirects/renders Parent, Student, Teacher, Admin, Accounts, Management, or Super Admin overview).
- `/parent/*` — Sibling switcher, attendance calendar, homework, results, fee payment & receipts, messaging, leave requests, PTM, timetable, documents, transport, achievements.
- `/student/*` — Dashboard, timetable, attendance, assignments & submissions, learning materials, exams & results, library, documents, **Junior College hub** (FYJC/SYJC subject combos, practical batches, lab attendance, journal submissions, HSC eligibility).
- `/teacher/*` — Assigned classes/subjects, quick daily attendance register (with duplicate prevention + correction audit), homework publisher & submission evaluator, marks entry sheet, remarks, parent messaging, leave requests, class reports.
- `/admin/*` — Full CRUD ERP console with search/filter/sort/pagination/export across: Admissions, Students, Parents/Guardians, Classes & Divisions, Academic Years & Terms, Subjects, Teachers & Staff, Timetables, Examinations & Result Publishing, Certificates, Library, Transport, Inventory, Documents, Institution & Branding Settings, DPDP Consent Records, Audit Logs.
- `/accounts/*` — Fee structures & components, student ledgers, demand generation, test/gateway payments, immutable receipts, reconciliation view, refunds/adjustments, scholarships/discounts, financial reports.
- `/management/*` — Executive analytics (enrollment, class strength, attendance %, fee collection vs dues, exam performance, admissions trend, teacher workload, pending tasks) with academic-year & date filters.
- `/super-admin/*` — Multi-institution onboarding, branding/configuration templates, platform role/permission matrix, system health & audit overview.
- `/notifications` — Centralized categorized notification inbox (`SUCCESS`, `WARNING`, `INFO`, `ALERT`) + channel preferences.
- `/messages` — Threaded parent-teacher-principal messaging with attachments metadata & SLA badges.
- `/ai-assistant` — Optional human-in-the-loop drafting & summary studio (circulars, announcements, academic progress summaries, NL report queries) requiring explicit review before publish. Never mutates marks, fees, or disciplinary records.

## 5. Cross-Cutting Authorization Model
Every request passes through:
1. **`JwtAuthGuard`** — Verifies signed access token & active non-revoked session ID in `sessions` table.
2. **`TenantGuard`** — Binds `req.institutionId` (Super Admin may switch target institution via explicit audited header).
3. **`PermissionsGuard`** — Checks `@RequirePermissions(...)` against the user's roles → `role_permissions` in DB (cached safely per request).
4. **Relationship Authorization (Service Layer)**:
   - `PARENT`: Must have an active `ParentStudent` link for the requested `studentId`.
   - `STUDENT`: Can only access their own `studentId` record.
   - `TEACHER`: Can only mark attendance / enter marks / publish homework for divisions/subjects present in `TeacherAssignment` (unless granted school-wide admin permission).
   - `MANAGEMENT` / `PRINCIPAL` / `ADMIN` / `ACCOUNTS`: Scoped strictly to their `institutionId`.

## 6. Key Design Decisions (ADRs)
- **ADR-001 (Modular Monolith):** Faster iteration, ACID DB transactions for finance & attendance, lower operational overhead for initial single/multi-school rollout.
- **ADR-002 (Relational Multi-Tenancy):** Shared PostgreSQL schema with mandatory `institutionId` foreign key + composite indexes on `(institutionId, ...)` for strong SaaS readiness without per-school DB sprawl.
- **ADR-003 (Immutable Finance Ledger):** Completed `payments` and `receipts` rows cannot be deleted via API. Adjustments/refunds create linked reversal entries (`refunds` / negative ledger entries) with reason + approver + audit log.
- **ADR-004 (Idempotent Payment Processing):** Every payment initiation and webhook/callback carries a unique `idempotencyKey` and `providerRef`. Duplicate callbacks return the existing processed transaction without double-crediting.
- **ADR-005 (Configurable Education Structure):** Boards (Maharashtra State Board, CBSE, ICSE, etc.), streams (Science, Commerce, Arts), grading bands, and academic years are database records, never hardcoded enums.
- **ADR-006 (Bilingual i18n):** Static UI copy lives in `apps/web/src/i18n/en.json` and `apps/web/src/i18n/mr.json`. User-entered institutional content supports optional Marathi fields/display.
- **ADR-007 (DPDP Readiness):** Explicit `ConsentRecord` table tracking guardian verification, purpose, notice version, timestamp, and withdrawal — plus `AuditLog` tracking exports and sensitive access.
