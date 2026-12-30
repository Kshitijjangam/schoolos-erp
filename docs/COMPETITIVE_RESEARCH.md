# Competitive Research — SchoolOS Reference Ecosystems

**Last Updated:** 2026-12-30  
**Scope:** Publicly accessible product listings, documentation, orientation summaries, and published workflows only. No proprietary code, private APIs, or protected branding/assets are used.

---

## 1. Target Institution Context
**Parents' Association English School & Junior College of Science, Satara, Maharashtra, India**  
Public listings confirm an institution serving:
- Pre-primary (Nursery / Kindergarten)
- Primary & Secondary (Standards I–X)
- Higher Secondary / Junior College (Standards XI–XII, FYJC & SYJC, Science stream — with future stream configurability such as Commerce/Arts)
- Medium: English (with bilingual English + Marathi parent communication need in Satara/Maharashtra)
- Operating context: Maharashtra State Board / HSC (and configurable for CBSE/ICSE/other boards in SaaS mode).

---

## 2. Ecosystem A: MIT World Peace University (MIT-WPU)

### Publicly Observed Components
1. **CAS / Academic & Campus Administration System**
   - Publicly documented institutional ERP patterns (CAS/ERP reference documentation):
     - Continuous internal evaluation & grade card rules (grace marks policies, theory/practical splits, backlog/eligibility tracking).
     - Structured 360° feedback cycles and outcome/attainment tracking.
     - Faculty workload, timetable, and examination/result management.
     - Academic governance hierarchy (Principal/Head/HOD/Faculty/Registrar/Accounts).
2. **My MIT-WPU / WPU Rainbow Integrated Education Management System**
   - Unified web + mobile ERP access tying student enrollment, academic calendars, attendance, exams, grade cards, and fee accounts together.
   - Multi-category notification center distinguishing:
     - **Success** (achievements, recognitions)
     - **Warning** (admin memos, low attendance warnings)
     - **Info** (circulars, notices, profile acknowledgments)
     - **Alert** (pending fees, assignments, required actions)
3. **MIT-WPU ILIP (Institute Linking with Parents)**
   - Dedicated parent-facing mobile app (Google Play & Apple App Store listings).
   - Real-time mirror of student academic schedule, attendance, deadlines, announcements, news, events, and gallery — bridging the gap between a university-grade ERP and parent visibility.

### Key Strengths Worth Reproducing (Independently)
- **Categorized Notification Taxonomy** (`SUCCESS`, `WARNING`, `INFO`, `ALERT`) so urgent fee/attendance warnings aren't buried under general news.
- **Junior College Rigor**: Batch-wise practical timetables, lab attendance, internal assessment splits, journal submission status, and HSC eligibility tracking (minimum attendance threshold + practical completion).
- **Clear Institutional Leadership Views**: Academic profile, intake/enrollment, fee ledger, and attendance analytics in one executive workspace.

### Gaps & Opportunities for Differentiation
- MIT-WPU systems are higher-ed centric; they lack pre-primary/primary daily school diary workflows (homework, gentle teacher remarks, bus/dispersal info, multiple siblings under one parent).
- Our design **unifies K–10 school simplicity with FYJC/SYJC junior college rigor** in one multi-tenant SaaS codebase.

---

## 3. Ecosystem B: Podar International School

### Publicly Observed Components
1. **BetweenUs (Parent–School Communication Portal)**
   - Documented in public Podar parent orientation materials and PTA summaries:
     - Parent invite flow post-admission tied to registered email ID.
     - Daily school diary / circulars / announcements.
     - Homework & worksheet distribution with attachments.
     - Direct class teacher & subject teacher messaging with SLA expectations (e.g., responses within 2 working days).
     - PTA / Parent-Teacher Meeting (PTM) coordination.
     - Transport/dispersal alerts and gate timings.
2. **LoopLearning (LMS & School Mobile App)**
   - Public Apple App Store listing (`id6504095035`) and public tutorial references:
     - Unified role support (Principal, Teacher, Student, Parent).
     - Daily announcements, homework tasks, downloadable PDF/image resources.
     - Built-in **UPI fee payment** support (version history emphasizes fixing payment reliability & download handling!).
     - Notification toggles and password management.

### Key Strengths Worth Reproducing (Independently)
- **Frictionless Parent Portal**: Mobile-first daily summary card (attendance today, homework due, pending fees, latest circular) with one-tap sibling switching.
- **Integrated LMS + ERP**: Homework creation → student submission/view → teacher review remarks → parent visibility in one closed loop.
- **Structured Parent-Teacher Messaging**: Threaded conversations scoped by child + teacher role (Class Teacher, Subject Teacher, Principal) with response SLA tracking.

### Gaps & Opportunities Observed in Public Reviews
- Public user feedback on LoopLearning highlights **slow loading on mobile**, **PDF/attachment download issues**, and **payment callback glitches** (e.g. iOS UPI redirect failures).
- **PTA pain points documented publicly**: confusion over which books/homework apply on which day, delayed transparency around free/substituted periods, lack of clarity on topic-level exam blueprints.
- **Our Differentiators**:
  1. **Idempotent, server-verified payment engine** with immutable receipt numbers and reconciliation dashboard so zero "paid-but-still-pending" glitches occur.
  2. **Native English + Marathi (मराठी) UI** from day one — essential for Satara & Maharashtra families, unlike English-only international school portals.
  3. **DPDP Act 2023 & Rules 2025 Readiness**: Built-in verifiable parental consent tracking, strict child-data access scoping, and audit logs of every sensitive view/edit.
  4. **Zero-clutter performance**: Server-side pagination, indexed PostgreSQL queries, clean mobile-first responsive UI.
  5. **Human-in-the-loop AI Assistant**: Optional drafting & progress summaries that always require staff review before publication and never touch marks or fees.

---

## 4. Feature Matrix & Design Decisions

| Capability | MIT-WPU Pattern | Podar Pattern | SchoolOS Decision |
|---|---|---|---|
| Multi-child parent switching | Single ward typical | Supported via account | First-class `parent_students` M:N + multiple guardians |
| Categorized notifications | Success/Warning/Info/Alert | General push | Typed alerts + channel preferences + delivery log |
| Junior college practicals & HSC | University-grade | Minimal/school-only | First-class FYJC/SYJC streams, batches, lab attendance, journals, eligibility |
| Homework & assignment loop | Assignment deadlines | BetweenUs/LoopLearning | Create → submit → grade/remark → parent notification |
| Fee payments & reconciliation | Integrated portal | UPI app flow | Immutable ledger, idempotent test gateway (Razorpay-ready), receipts, refunds |
| Bilingual support | English-centric | English-centric | Full `en` + `mr` JSON i18n from day one |
| RBAC & tenant isolation | Role-based | Role-based | Multi-tenant `institutionId` + fine-grained permissions + relationship guards |
| Privacy & consent | Standard TLS | Standard app | DPDP Act 2023 verifiable parental consent log & audit trail |

---

## 5. Research Limitations
- Research relied strictly on publicly accessible web pages, app store listings, institutional PDFs, and public PTA summaries.
- No internal admin screens, private APIs, or proprietary workflows behind authenticated portals of MIT-WPU or Podar were accessed.
- Feature parity decisions are designed independently to solve the underlying operational needs of Indian K–12 + Junior College institutions.
