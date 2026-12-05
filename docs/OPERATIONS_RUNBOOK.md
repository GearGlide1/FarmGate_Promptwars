# FarmGate Operations Runbook

This runbook covers operational dashboards, alert routing, rollback, and data restore procedures for FarmGate (`farmgate-81a7b`).

## 1. Operational Dashboards

Configure a Google Cloud Monitoring dashboard tracking:

- **API Availability & Errors**: Request count by HTTP status (`2xx`, `401/403`, `409` contention, `429` quota, `5xx`), with `requestId` correlation in Cloud Logging (never log tokens, transcripts, full addresses, or `GROQ_API_KEY`).
- **API Latency**: Non-AI endpoint p50 / p95 / p99 latency (target p95 <= 1s excluding cold starts).
- **AI Voice Pipeline**: `/api/v1/ai/transcribe` and `/api/v1/ai/listing-draft` request rate, p95 duration (target <= 15s for 30s audio), 429 rate-limit count, 504 timeout count, and fallback rate.
- **Database & Concurrency**: RTDB/Firestore read/write ops, transaction retries/conflicts (`409`), and storage growth.
- **Cost & Quotas**: Cloud Run instance count (bounded by max instances), Groq token/audio usage, and Firebase billing budget utilization.

## 2. Alert Routing

| Condition | Threshold | Severity | Routing |
|---|---|---|---|
| API 5xx error rate | > 5% over 5 minutes | Critical | Primary on-call Pager/Slack + Email |
| AI pipeline failure rate | > 20% across >= 20 requests | Warning | Engineering Slack + Email |
| API p95 latency | > 2,000 ms for 10 minutes | Warning | Engineering Slack |
| Billing budget | 50% / 80% / 100% of monthly cap | Warning / Critical | Finance + Engineering Lead |

All alerts include service name, environment (`staging` / `production`), and a direct link to Cloud Logging filtered by `severity>=ERROR` and `requestId`.

## 3. Rollback Procedure

### API (Cloud Run)
1. Identify the last known-good revision:
   ```bash
   gcloud run revisions list --service=farmgate-api --region=asia-south1
   ```
2. Shift 100% of traffic back to the previous revision:
   ```bash
   gcloud run services update-traffic farmgate-api --region=asia-south1 --to-revisions=<PREVIOUS_REVISION>=100
   ```
3. Verify `/api/health` returns `200 OK`.

### Frontend (Firebase Hosting)
1. Roll back to the previous Hosting release in the Firebase Console (Hosting -> Release history -> Rollback) or via CLI:
   ```bash
   firebase hosting:clone <SOURCE_SITE>:<PREVIOUS_VERSION> <TARGET_SITE>:live
   ```
2. **Non-destructive data rule**: Never roll back database state destructively. Use forward-compatible fields and audited repair scripts if schema changes were deployed.

## 4. Backup and Tested Data Restore Procedure

- **Targets**: RPO 24 hours, RTO 4 hours.
- **Automated Backups**: Schedule daily Firebase Realtime Database / Firestore automated exports to a versioned Cloud Storage bucket (`gs://farmgate-backups-<env>`).
- **Restore Rehearsal / Execution**:
  1. Download or select the target backup snapshot from `gs://farmgate-backups-<env>/<YYYY-MM-DD>/`.
  2. Restore into **staging** first (`FIREBASE_DATABASE_ROOT=/restore-verify-<date>` or staging project) to verify integrity without impacting production:
     ```bash
     firebase database:set /restore-verify-<date> ./backup.json --project farmgate-81a7b --instance farmgate-81a7b-default-rtdb
     ```
  3. Validate record counts (`users`, `market/listings`, `market/orders`, `market/dispatches`) and run `GET /api/health` + smoke read checks.
  4. For production recovery, restore to a new clean path or staging-verified database and switch `FIREBASE_DATABASE_ROOT` / service config atomically.

## 5. Production Commercial Mode Guardrails

Before enabling real commercial traffic:
- Set `ENABLE_DEMO_AUTH=false`
- Set `ENABLE_DEMO_SETTLEMENT=false`
- Set `VITE_DATA_MODE=live`
- Ensure `GROQ_API_KEY` and `DEMO_AUTH_SECRET` are stored only in Secret Manager (never in `VITE_*` variables or client bundles).
- Verify `database.rules.json`, `firestore.rules`, and `storage.rules` deny direct client reads/writes.
