# FinCore incident simulation runbook

1. Record UTC start time, request ID, affected synthetic transfer/event IDs, and observed symptom.
2. Reproduce only with synthetic data in the local environment.
3. Inspect API logs and the `Transfer`, `LedgerEntry`, and `PaymentEvent` records.
4. Verify the ledger invariant for each transfer: sum of its entries must equal zero.
5. Check webhook provider event IDs for duplicates; confirm unique constraint prevented reprocessing.
6. Identify root cause and blast radius; do not manually edit ledger rows.
7. Implement a code fix and regression test; rerun unit, integration and failure-path suites.
8. Recover via a controlled compensating transaction/reversal workflow (not destructive ledger mutation).
9. Document timeline, root cause, corrective action, recovery proof, and recurrence prevention.

This educational baseline does not implement a complete reversal/settlement workflow; those are explicit extension tasks.
