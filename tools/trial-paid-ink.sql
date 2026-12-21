-- Install after trial-ink-migration.sql. Starts off; never populate with plaintext codes.
CREATE TABLE IF NOT EXISTS trial_paid_ink_config (
  id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),
  provider_cap INTEGER NOT NULL DEFAULT 0 CHECK(provider_cap>=0)
);
INSERT OR IGNORE INTO trial_paid_ink_config(id) VALUES(1);
CREATE TABLE IF NOT EXISTS trial_paid_ink_codes (
  digest TEXT NOT NULL PRIMARY KEY CHECK(length(digest)=64),
  added_at INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK(amount IN(1000000,3000000)),
  redeemed_at INTEGER,
  pass_id TEXT REFERENCES trial_passes(id),
  revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN(0,1)),
  CHECK((redeemed_at IS NULL)=(pass_id IS NULL))
);
CREATE INDEX IF NOT EXISTS trial_paid_ink_codes_pass ON trial_paid_ink_codes(pass_id) WHERE pass_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS trial_paid_ink_calls (
  call_id TEXT PRIMARY KEY REFERENCES trial_calls(id) ON DELETE RESTRICT,
  pass_id TEXT NOT NULL REFERENCES trial_passes(id),
  reserved INTEGER NOT NULL CHECK(reserved BETWEEN 1 AND 24000)
);
CREATE INDEX IF NOT EXISTS trial_paid_ink_calls_pass ON trial_paid_ink_calls(pass_id);
CREATE TABLE IF NOT EXISTS trial_paid_ink_recoveries (
  pass_id TEXT NOT NULL PRIMARY KEY REFERENCES trial_passes(id),
  digest TEXT NOT NULL UNIQUE CHECK(length(digest)=64)
);
CREATE TABLE IF NOT EXISTS trial_paid_ink_only_passes (
  pass_id TEXT NOT NULL PRIMARY KEY REFERENCES trial_passes(id)
);
