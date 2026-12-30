# SchoolOS Roadmap

- [x] **Stage 1 — Discovery & Architecture**: Workspace audit, MIT-WPU & Podar competitive research, DPDP compliance design, architecture, DB schema, roadmap, Docker Postgres config.
- [x] **Stage 2 — Monorepo & Core Auth/RBAC**: pnpm workspace, NestJS + Prisma + PostgreSQL 16 schema push, JWT + Refresh Sessions + TOTP MFA, RBAC + tenant isolation, Institution & branding config, Swagger OpenAPI.
- [x] **Stage 3 — Core SIS & People**: Academic years/terms, classes/divisions/streams, subjects, admissions, students, multiple guardians/parents (M:N), teachers, staff, enrollments, teacher assignments.
- [x] **Stage 4 — Portals, Attendance, Comms & Notifications**: Parent portal (mobile-first, sibling switcher), Teacher portal, Attendance register (duplicate prevention + correction audit), Leave requests, Parent-Teacher-Principal messaging, PTM scheduling, Announcements/Circulars, Categorized notification engine.
- [x] **Stage 5 — Academics, Exams & Junior College**: Homework & assignments + submissions, learning resources, timetables, examinations, marks entry, grade calculation, result publishing, report cards, FYJC/SYJC Science practical batches, lab attendance, journal submissions, HSC eligibility tracking.
- [x] **Stage 6 — Accounts & Fee Engine**: Fee structures/components, scholarships/discounts, late fees, student ledgers & demand generation, Razorpay-compatible test payment flow with HMAC + idempotency, immutable receipts, reconciliation, refunds/adjustments, financial reports.
- [x] **Stage 7 — Admin Operations & Management Analytics**: Library, Transport, Inventory, Certificates, Document locker (signed URLs), DPDP consent records, Audit logs, Management KPI dashboard with Recharts analytics, Super Admin multi-tenant onboarding.
- [x] **Stage 8 — Optional AI Studio & Bilingual Polish**: Human-in-the-loop circular/announcement/progress summary drafting, NL report queries (read-only), full English (`en`) & Marathi (`mr`) UI localization.
- [x] **Stage 9 — Testing & Verification**: All 18 end-to-end workflows + RBAC/relationship security tests passed against live PostgreSQL, full API & Web production builds clean, PostgreSQL compressed backup verified (`29K`), live browser verification running.

## Next Iteration Enhancements (Post-V1 Backlog)
- Integrate live Razorpay production keys & webhook endpoint (after management approval).
- Connect S3/MinIO object storage for binary document uploads.
- Connect live FCM/Email/SMS/WhatsApp Business notification providers with approved DLT templates.
- Add full Playwright automated browser regression suite in CI/CD (GitHub Actions).
- Add bulk Excel/CSV admission & timetable import wizard with dry-run validation.
