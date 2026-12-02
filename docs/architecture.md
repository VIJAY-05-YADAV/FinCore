# Architecture and ownership

- Next.js owns presentation only; it never decides whether a transfer is financially valid.
- Express owns users, wallets, beneficiaries, transfers, ledger entries, disputes, webhook event records, and audit events.
- PostgreSQL is the authoritative system of record.
- FastAPI owns isolated fee calculation and synthetic risk analytics; it does not mutate wallet balances.
- Redis is provisioned for future caching/job queues; no queue worker is wired in this baseline.

```mermaid
flowchart LR
  U[Customer / Operations] --> FE[Next.js UI]
  FE --> API[Express REST API]
  API --> DB[(PostgreSQL)]
  API -. future jobs .-> R[(Redis)]
  API --> PY[FastAPI Analytics]
  PY --> API
```

Transfer flow: authenticate -> validate payload -> require idempotency key -> find source/destination -> database transaction -> conditional debit -> credit -> create transfer -> write balanced ledger entries -> audit event -> return result.
