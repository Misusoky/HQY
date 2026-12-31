CREATE TABLE IF NOT EXISTS trial_ink_receipts (
  call_id TEXT PRIMARY KEY NOT NULL REFERENCES trial_calls(id) ON DELETE CASCADE,
  pass_id TEXT NOT NULL REFERENCES trial_passes(id),
  action_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  quote INTEGER NOT NULL CHECK (quote>=0),
  hold INTEGER NOT NULL CHECK (hold>=0),
  settled INTEGER NOT NULL DEFAULT 0 CHECK (settled IN (0,1)),
  attempts TEXT NOT NULL DEFAULT '[]',
  reserved INTEGER NOT NULL DEFAULT 24000 CHECK (reserved>=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS trial_ink_settled_action
  ON trial_ink_receipts(pass_id,action_id) WHERE settled=1;
CREATE INDEX IF NOT EXISTS trial_ink_action
  ON trial_ink_receipts(pass_id,action_id);

CREATE TABLE IF NOT EXISTS trial_ink_pool (
  id INTEGER PRIMARY KEY CHECK (id=1),
  adjustment INTEGER NOT NULL
);
INSERT OR IGNORE INTO trial_ink_pool(id,adjustment) VALUES(1,0);
CREATE TRIGGER IF NOT EXISTS trial_ink_pool_add AFTER INSERT ON trial_ink_receipts BEGIN
  UPDATE trial_ink_pool SET adjustment=adjustment+NEW.hold-NEW.quote*NEW.settled WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS trial_ink_pool_update AFTER UPDATE OF hold,settled,quote ON trial_ink_receipts BEGIN
  UPDATE trial_ink_pool SET adjustment=adjustment+NEW.hold-OLD.hold-NEW.quote*NEW.settled+OLD.quote*OLD.settled WHERE id=1;
  UPDATE trial_calls SET cost=NEW.quote WHERE id=NEW.call_id AND NEW.settled=1 AND OLD.settled=0;
END;
CREATE TRIGGER IF NOT EXISTS trial_ink_pool_remove AFTER DELETE ON trial_ink_receipts BEGIN
  UPDATE trial_ink_pool SET adjustment=adjustment-OLD.hold+OLD.quote*OLD.settled WHERE id=1;
END;

-- Reconcile the shared trial pool against independently observed provider invoices.
-- One non-overlapping Beijing day per provider; raw receipts and player charges are unchanged.
CREATE TABLE IF NOT EXISTS trial_pool_invoice_reconciliation (
  provider TEXT NOT NULL,
  day_start_ms INTEGER NOT NULL CHECK ((day_start_ms + 28800000) % 86400000 = 0),
  observed_ms INTEGER NOT NULL CHECK (observed_ms >= day_start_ms + 86400000),
  held_micros INTEGER NOT NULL CHECK (held_micros >= 0),
  billed_upper_micros INTEGER NOT NULL CHECK (billed_upper_micros >= 0),
  credit_micros INTEGER NOT NULL CHECK (credit_micros = MAX(held_micros - billed_upper_micros, 0)),
  evidence TEXT NOT NULL,
  PRIMARY KEY(provider, day_start_ms)
);
-- Insert only after the provider invoice is verified; compute held_micros from finalized
-- free-trial attempts for the same day and provider, excluding paid calls.
-- A provider-wide bill (including other sites) can be used as a conservative upper
-- bound; do not zero ambiguous attempts or overwrite this row on a retry.

CREATE INDEX IF NOT EXISTS trial_ink_interrupted ON trial_ink_receipts(created_at) WHERE attempts='[]' AND settled=0 AND quote=0;
