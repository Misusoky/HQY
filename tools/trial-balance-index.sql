-- Additive indexes for D1. Run before the corresponding query rollout.
CREATE INDEX IF NOT EXISTS trial_calls_billable_by_pass_date
ON trial_calls(pass_id, created_at, cost, id) WHERE cost<>0;

CREATE INDEX IF NOT EXISTS trial_ink_pending_by_pass_date
ON trial_ink_receipts(pass_id, created_at) WHERE settled=0;
