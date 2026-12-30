# Deployment & Operations Guide — SchoolOS

## Environment Configuration
Copy `.env.example` to environment-specific secrets (never commit `.env` files to git).

Required production overrides:
- `DATABASE_URL`: Managed PostgreSQL 16 (TLS enabled, automated PITR backups).
- `JWT_ACCESS_SECRET`: Cryptographically random 64-byte string.
- `PAYMENT_MODE=RAZORPAY_LIVE` & real `PAYMENT_WEBHOOK_SECRET` (only after explicit management approval).
- `STORAGE_DRIVER=s3` with S3-compatible bucket (private bucket + short-lived presigned URLs).
- `CORS_ORIGIN`: Exact production web origin(s).

## Backup & Restore
```bash
# Run compressed backup
chmod +x infra/backups/backup.sh
./infra/backups/backup.sh

# Restore test
gunzip -c infra/backups/dumps/<file>.sql.gz | docker exec -i schoolos-postgres psql -U schoolos schoolos_db
```
Schedule daily backups via cron or managed DB automated snapshots and test restores monthly.

## Production Security Checklist
1. Disable/remove synthetic `@schoolos.demo` seed accounts before go-live.
2. Enforce MFA for `SUPER_ADMIN`, `ADMIN`, `PRINCIPAL`, `MANAGEMENT`, `ACCOUNTS`.
3. Enable HTTPS/TLS termination with HSTS and strict firewalling (PostgreSQL never publicly exposed).
4. Review DPDP Act 2023 privacy notice text and parental consent language with legal counsel.
5. Configure centralized logging/alerting for `AUTH_LOGIN_FAILED`, `BULK_STUDENT_EXPORT_CSV`, and payment verification failures.
