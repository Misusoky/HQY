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
