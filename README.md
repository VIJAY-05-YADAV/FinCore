# FinCore — Digital Wallet, Ledger & Payment Processing Platform

A runnable educational fintech simulation based on the supplied 15-assessment brief. **All balances and payments are synthetic. This is not a bank, does not move real money, and is not production/compliance certified.**

## Stack
- Next.js + React + TypeScript customer dashboard
- Express + TypeScript REST API, JWT authentication, Zod validation, role checks
- PostgreSQL + Prisma data model
- Python FastAPI Decimal fee calculation and synthetic risk analytics
- Redis service included in Docker Compose for future background-job expansion
- Docker Compose local environment; Jest/Pytest starter tests

## Quick start (recommended: Docker Desktop)
1. Install Docker Desktop and start it.
2. Extract this folder and open a terminal in the `fincore` directory.
3. Run `docker compose up --build` and wait for the API/database startup messages.
4. Open the UI at http://localhost:3000, API health at http://localhost:4000/health, analytics docs at http://localhost:8000/docs.
5. Sign in using `customer@fincore.local` / `Demo@12345`.

The API container creates the database schema and seeds demo users on startup. The demo recipient account is `friend@fincore.local` / `Demo@12345`. To transfer, get the destination wallet ID from PostgreSQL with:

```sql
SELECT u.email, w.id AS wallet_id, w.balance FROM "User" u JOIN "Wallet" w ON w."userId"=u.id;
```

Paste the `friend@fincore.local` wallet ID in the transfer form. The sender demo account starts with INR 25,000; the friend account starts with INR 5,000.

## Local development without Docker
Prerequisites: Node.js 22+, Python 3.11+, PostgreSQL 16+. Start PostgreSQL and create a `fincore` database, then:

```bash
cp .env.example .env
cd backend && npm install
# Set DATABASE_URL in your shell or backend/.env
npx prisma generate && npx prisma db push && npm run seed
npm run dev
```

In a second terminal:
```bash
cd analytics && python -m venv .venv
# Windows: .venv\\Scripts\\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

In a third terminal:
```bash
cd frontend && npm install
# NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev
```

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Customer | customer@fincore.local | Demo@12345 |
| Customer / recipient | friend@fincore.local | Demo@12345 |
| Operations analyst | ops@fincore.local | Demo@12345 |

## REST API
Base URL: `http://localhost:4000`
- `POST /api/auth/register` — create customer and starter INR wallet
- `POST /api/auth/login` — issue 2-hour JWT
- `GET /api/me`, `GET /api/wallets`
- `GET/POST /api/beneficiaries`
- `GET/POST /api/transfers` — transfer requires `Idempotency-Key`; uses DB transaction and conditional debit
- `GET /api/statements` — ledger entries
- `POST /api/disputes` — open dispute for an owned outgoing transfer
- `POST /api/webhooks/simulated` — simulated webhook; requires `x-webhook-secret: local-webhook-secret`; event ID deduplicated
- `GET /api/operations/alerts` — role-protected synthetic high-value alerts
- `GET /api/admin/audit` — role-protected audit events

All authenticated endpoints require `Authorization: Bearer <token>`. Swagger-style API contract and sample requests are in `docs/`.

## Python analytics
- `GET http://localhost:8000/health`
- `POST http://localhost:8000/api/fees?amount=100.00&rate=0.025` — Decimal rounding
- `POST http://localhost:8000/api/risk/analyze` — velocity/high-value flags; scores are decision support only, not proof of fraud

## Tests
```bash
cd backend && npm install && npx prisma generate && npm test
cd ../analytics && pip install -r requirements.txt && pytest -q
```
The backend Jest suite currently validates core financial invariants. The Python suite tests health, Decimal fee rounding, and risk scoring. Expand these into database-backed integration, concurrency, auth, webhook-signature and Playwright end-to-end tests before claiming full assessment completion.

## Assessment coverage map (15 items)
1. Financial customer frontend — wallet dashboard, balance, transaction list, transfer form.
2. Financial REST APIs — auth, wallets, beneficiaries, transfers, statements, disputes, ops, audit.
3. Double-entry ledger — ledger entry schema; each transfer records equal debit/credit rows.
4. Identity & authorization — bcrypt password hashing, JWT, role-based route middleware.
5. Python financial calculations — Decimal-based fee endpoint and tests.
6. FastAPI risk analytics — high-value and velocity indicators on synthetic data.
7. Transfer consistency — DB transaction, conditional debit, idempotency key.
8. Payment/notification integrations — signed simulated webhook and duplicate event handling; no live provider/email/SMS integration.
9. Containerized stack — frontend, API, analytics, PostgreSQL, Redis via Compose.
10. Git/change governance — repository structure and semantic commit guidance; branch protections are configured in GitHub, not by this code.
11. Secure CI/CD — starter GitHub Actions workflow; add scanning, artifact signing, approvals and deployment secrets for a real pipeline.
12. Ledger/payment testing — starter unit tests; concurrency and full DB failure-path tests remain to be added.
13. Financial API contracts — OpenAPI generated by FastAPI; Express API contract and Postman collection in docs.
14. Secure deployment/recovery — local Compose only; HTTPS, backups, restore drills and production monitoring are deployment tasks.
15. Incident simulation — synthetic webhook and alert endpoints; incident runbook template in docs.

## Important limitations
This is a functional learning baseline, not a completed production-grade banking system. No live payment gateway, SMS/email vendor, MFA, refresh-token revocation, settlement provider, refund/reversal workflow, full dispute console, background worker, monitoring stack, or cloud deployment is configured. The transfer idempotency key is unique in the database, but a production implementation should also persist/replay the complete response and use stricter isolation/locking and comprehensive concurrent-request tests. Use synthetic data only. Never use real credentials or funds.
