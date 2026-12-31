-- Deploy disabled. Enable only after exercising a dedicated trial pass in production.
CREATE TABLE IF NOT EXISTS trial_ink_rollout (
  id INTEGER PRIMARY KEY CHECK (id=1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  pilot TEXT
);
INSERT OR IGNORE INTO trial_ink_rollout(id,enabled) VALUES(1,0);
