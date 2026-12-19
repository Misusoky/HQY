CREATE TABLE IF NOT EXISTS trial_passes (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS trial_calls (
  id TEXT PRIMARY KEY,
  pass_id TEXT NOT NULL REFERENCES trial_passes(id),
  cost INTEGER NOT NULL CHECK(cost >= 0),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS trial_calls_pass ON trial_calls(pass_id);

CREATE TABLE IF NOT EXISTS trial_surveys (
  pass_id TEXT PRIMARY KEY NOT NULL REFERENCES trial_passes(id),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  improve TEXT NOT NULL CHECK(length(improve) BETWEEN 1 AND 1200),
  wish TEXT NOT NULL DEFAULT '' CHECK(length(wish)<=1200),
  created_at INTEGER NOT NULL,
  reward_day INTEGER NOT NULL
);

-- Before deploying the trial Worker, also apply tools/trial-pool-totals.sql.
-- Also apply tools/trial-call-billing.sql for provider usage evidence. It does
-- not alter historical charges. Missing audit rows are historical or in-flight;
-- an unresolved row is a hold, not provider-confirmed spending. Use DeepSeek
-- export by the dedicated trial key and same time window to reconcile old totals.

-- Apply tools/trial-pool-reconcile.sql before deploying the provider-baseline-aware Worker.
