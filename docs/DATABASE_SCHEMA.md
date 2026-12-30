# Database Schema — SchoolOS (PostgreSQL 16 + Prisma)

All tenant-owned tables include `institutionId` (indexed), `createdAt`, `updatedAt`, and soft-delete (`deletedAt`) where appropriate (never soft-deleting/deleting immutable financial transactions or audit logs).

## Entity Relationship Overview
```mermaid
erDiagram
  INSTITUTION ||--o{ CAMPUS : has
  INSTITUTION ||--o{ ACADEMIC_YEAR : has
  INSTITUTION ||--o{ USER : employs_or_enrolls
  INSTITUTION ||--o{ SCHOOL_CLASS : defines
  ACADEMIC_YEAR ||--o{ ACADEMIC_TERM : contains
  ACADEMIC_YEAR ||--o{ CLASS_ENROLLMENT : tracks
  SCHOOL_CLASS ||--o{ DIVISION : splits_into
  SCHOOL_CLASS ||--o{ SUBJECT : offers
  DIVISION ||--o{ CLASS_ENROLLMENT : enrolls
  STUDENT ||--o{ CLASS_ENROLLMENT : enrolled_in
  PARENT ||--o{ PARENT_STUDENT : linked_to
  STUDENT ||--o{ PARENT_STUDENT : has_guardian
  STUDENT ||--o{ CONSENT_RECORD : covered_by
  USER ||--o| STUDENT : profile
  USER ||--o| PARENT : profile
  USER ||--o| TEACHER : profile
  USER ||--o| STAFF : profile
  USER ||--o{ USER_ROLE : assigned
  ROLE ||--o{ USER_ROLE : granted_to
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : includes
  TEACHER ||--o{ TEACHER_ASSIGNMENT : teaches
  DIVISION ||--o{ TEACHER_ASSIGNMENT : assigned_to
  SUBJECT ||--o{ TEACHER_ASSIGNMENT : subject_of
  DIVISION ||--o{ ATTENDANCE_SESSION : conducts
  ATTENDANCE_SESSION ||--o{ ATTENDANCE_RECORD : records
  STUDENT ||--o{ ATTENDANCE_RECORD : marked_in
  STUDENT ||--o{ LEAVE_REQUEST : requests
  EXAMINATION ||--o{ EXAMINATION_SUBJECT : schedules
  EXAMINATION_SUBJECT ||--o{ MARK : scores
  STUDENT ||--o{ MARK : receives
  STUDENT ||--o{ REPORT_CARD : summarized_in
  FEE_STRUCTURE ||--o{ FEE_COMPONENT : breaks_down
  STUDENT ||--o{ STUDENT_FEE_LEDGER : billed
  STUDENT_FEE_LEDGER ||--o{ PAYMENT : settles
  PAYMENT ||--o{ PAYMENT_TRANSACTION : tracks_gateway
  PAYMENT ||--o| RECEIPT : issues
  PAYMENT ||--o{ REFUND : reverses
  CONVERSATION ||--o{ MESSAGE : contains
  ASSIGNMENT ||--o{ SUBMISSION : receives
  PRACTICAL_BATCH ||--o{ PRACTICAL_JOURNAL : tracks
```

## Core Table Groups
1. **Institution & Config**: `institutions`, `campuses`, `academic_years`, `academic_terms`, `grading_scales`, `holidays`, `school_events`.
2. **Security & Identity**: `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `sessions`, `audit_logs`, `consent_records`.
3. **People & Admissions**: `admissions`, `students`, `parents`, `guardians` (unified via `parents` + `parent_students` relationship metadata with guardian type, custody/pickup auth, primary flag), `teachers`, `staff`, `achievements`, `emergency_contacts`.
4. **Academics & Timetable**: `classes`, `divisions`, `subjects`, `streams`, `class_enrollments`, `teacher_assignments`, `timetables`.
5. **Junior College Extensions**: `practical_batches`, `practical_batch_students`, `practical_journals`, `hsc_records`.
6. **Attendance & Leave**: `attendance_sessions`, `attendance_records`, `leave_requests`, `staff_attendance`.
7. **Examinations & Results**: `examinations`, `examination_subjects`, `marks`, `student_remarks`, `report_cards`.
8. **Finance & Accounts**: `fee_structures`, `fee_components`, `scholarships`, `student_fee_ledgers`, `payments`, `payment_transactions`, `receipts`, `refunds`.
9. **Communication & Notifications**: `announcements`, `conversations`, `conversation_participants`, `messages`, `ptm_slots`, `ptm_bookings`, `notifications`, `notification_preferences`, `attachments`.
10. **Learning & Homework**: `homework`, `assignments`, `submissions`, `learning_resources`.
11. **Operations**: `library_books`, `library_transactions`, `transport_routes`, `transport_allocations`, `inventory_items`, `certificates`, `documents`.
12. **AI Assisted Drafts**: `ai_drafts` (reviewable drafts only, linked to author & reviewer, never auto-published).

## Critical Constraints & Indexes
- `class_enrollments`: unique `(academicYearId, studentId)` — one active class/division per student per academic year.
- `attendance_sessions`: unique `(divisionId, date, sessionType, subjectKey)` — prevents duplicate sessions (`subjectKey` is subject ID or `'DAILY'`).
- `attendance_records`: unique `(attendanceSessionId, studentId)` — prevents duplicate marks for same student/date/session.
- `marks`: unique `(examinationSubjectId, studentId)` — single authoritative mark per student per exam subject.
- `payments`: unique `(idempotencyKey)` and `(providerRef)` — guarantees idempotent processing.
- `receipts`: unique `(institutionId, receiptNumber)` — sequential immutable institutional receipt numbers.
- `parent_students`: unique `(parentId, studentId)` — clean M:N linking multiple guardians per child and multiple children per parent.
- Composite tenant indexes on `(institutionId, ...)`, `(studentId, date)`, `(status, createdAt)` for fast paginated ERP lists.

See the authoritative Prisma implementation in [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).
