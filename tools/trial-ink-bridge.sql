-- Keep the official-site linking UI closed until both deployments have been verified.
CREATE TABLE IF NOT EXISTS trial_ink_bridge (
  id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)), pilot TEXT
);
INSERT OR IGNORE INTO trial_ink_bridge(id,enabled) VALUES(1,0);
CREATE TABLE IF NOT EXISTS trial_ink_bridge_codes (
  id TEXT PRIMARY KEY, pass_id TEXT NOT NULL REFERENCES trial_passes(id),
  challenge TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS trial_ink_bridge_tokens (
  id TEXT PRIMARY KEY, pass_id TEXT NOT NULL REFERENCES trial_passes(id), expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS trial_ink_bridge_expiry ON trial_ink_bridge_codes(expires_at);
CREATE INDEX IF NOT EXISTS trial_ink_bridge_token_expiry ON trial_ink_bridge_tokens(expires_at);
CREATE TABLE IF NOT EXISTS trial_ink_notice_seen (
  pass_id TEXT PRIMARY KEY NOT NULL REFERENCES trial_passes(id), opened_at INTEGER NOT NULL
);
