# Known Issues & Technical Debt — SchoolOS

| ID | Area | Severity | Description | Status |
|---|---|---|---|---|
| KI-001 | Integrations | Low | Email/SMS/FCM/WhatsApp channels use database-backed delivery adapters (`LOGGED_SIMULATION`) in local dev until real provider credentials are supplied. | Tracked |
| KI-002 | Payments | Low | Payment gateway runs in `TEST_MODE` (HMAC-verified simulated Razorpay checkout) until live merchant keys are approved and configured. | Tracked |
| KI-003 | Storage | Low | File uploads default to local signed-URL disk storage under `apps/api/uploads`; S3-compatible MinIO/AWS adapter config is scaffolded for production. | Tracked |
| KI-004 | AI Studio | Low | Optional AI drafting module uses a deterministic structured template engine by default when no external LLM API key is configured, ensuring zero fabrication and 100% human-in-the-loop review. | Tracked |
