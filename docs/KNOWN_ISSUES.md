# Known Issues & Technical Debt — SchoolOS

| ID | Area | Severity | Description | Status |
|---|---|---|---|---|
| KI-001 | Integrations | Low | Email/SMS/FCM/WhatsApp channels use database-backed delivery adapters (`LOGGED_SIMULATION`) in local dev until real provider credentials are supplied. | Tracked |
| KI-002 | Payments | Low | Payment gateway runs in `TEST_MODE` (HMAC-verified simulated Razorpay checkout) until live merchant keys are approved and configured. | Tracked |
| KI-003 | Storage | Low | File uploads default to local signed-URL disk storage under `apps/api/uploads`; S3-compatible MinIO/AWS adapter config is scaffolded for production. | Tracked |
| KI-004 | AI Studio | Low | Optional AI drafting module uses a deterministic structured template engine by default when no external LLM API key is configured, ensuring zero fabrication and 100% human-in-the-loop review. | Tracked |
| KI-005 | i18n | Low | Navigation, headers, tabs, announcements, events, and primary buttons translate between `en` and `mr`; some inner table sub-labels and card helper paragraphs are still English-only and slated for full key extraction. | Tracked |
| KI-006 | Test Data | Low | Running `tests/e2e/verify-workflows.mjs` leaves timestamped synthetic `E2E-*` / `Test Grade *` records in the local dev DB (useful for inspection; re-seed/reset DB before demos if desired). | Tracked |
