# API Reference — SchoolOS

Interactive OpenAPI / Swagger UI is served live at:
- **`http://localhost:4000/api/docs`**
- Base URL: **`http://localhost:4000/api/v1`**

## Endpoint Groups
| Prefix | Module | Auth |
|---|---|---|
| `/health` | Health & DB connectivity | Public |
| `/auth/*` | Login, Refresh, Logout, `/me`, Language (`en`/`mr`), TOTP MFA setup/enable, Sessions, Password change | Public (login/refresh) / Bearer JWT |
| `/institution/*` | Branding config, Academic Years, Terms, Holidays, School Events, SaaS Tenants (`SUPER_ADMIN`) | Bearer JWT + RBAC |
| `/people/*` | Admissions, Students, My Children, Link Guardians (M:N), Teachers, Staff, Achievements, DPDP Consents | Bearer JWT + RBAC + Relationship |
| `/academics/*` | Streams, Classes, Divisions, Subjects, Enrollments, Teacher Assignments, Timetables, Junior College Practical Batches, Journals, HSC Eligibility | Bearer JWT + RBAC |
| `/attendance/*` | Roster fetch, Mark/Correct Attendance (duplicate-proof + guardian alerts), Student summary, Leave apply/review | Bearer JWT + RBAC + Teacher/Parent Scope |
| `/learning/*` | Homework (+ guardian/student alerts), Assignments, Submissions, Evaluation, Learning Resources | Bearer JWT + RBAC |
| `/exams/*` | Examinations, Marks Sheet, Bulk Marks Entry, Publish Results (report cards + alerts), Remarks | Bearer JWT + RBAC |
| `/finance/*` | Fee Structures, Student Ledgers, Demand Generation, Idempotent Payment Initiate & HMAC Verify, Immutable Receipts, Reconciliation, Refunds, Summary | Bearer JWT + RBAC + Parent Scope |
| `/comms/*` | Bilingual Announcements, Conversations & Messages, Messaging Contacts, PTM Slots & Booking, Categorized Notifications | Bearer JWT |
| `/operations/*` | Library Books & Issue, Transport Routes, Inventory, Certificates, Signed Document Locker | Bearer JWT + RBAC |
| `/analytics/*` | Management Dashboard KPIs, Immutable Audit Logs, Audit-logged CSV Export, Human-in-the-Loop AI Draft Studio | Bearer JWT + RBAC |
