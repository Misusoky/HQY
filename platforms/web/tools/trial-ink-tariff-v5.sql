-- Execute as one atomic batch on the existing trial database before deployment.
CREATE TABLE trial_ink_receipts_v5 (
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
INSERT INTO trial_ink_receipts_v5 (rowid,call_id,pass_id,action_id,created_at,quote,hold,settled,attempts,reserved)
SELECT rowid,call_id,pass_id,action_id,created_at,quote,hold,settled,attempts,
CASE WHEN quote>0 THEN quote WHEN attempts='[]' THEN 24000 ELSE 0 END FROM trial_ink_receipts;
DROP TABLE trial_ink_receipts;
ALTER TABLE trial_ink_receipts_v5 RENAME TO trial_ink_receipts;
CREATE UNIQUE INDEX IF NOT EXISTS trial_ink_settled_action
  ON trial_ink_receipts(pass_id,action_id) WHERE settled=1;
CREATE INDEX IF NOT EXISTS trial_ink_action
  ON trial_ink_receipts(pass_id,action_id);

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

CREATE INDEX IF NOT EXISTS trial_ink_interrupted ON trial_ink_receipts(created_at) WHERE attempts='[]' AND settled=0 AND quote=0;
CREATE INDEX IF NOT EXISTS trial_ink_pending_by_pass_date
ON trial_ink_receipts(pass_id, created_at) WHERE settled=0;


CREATE TABLE trial_paid_ink_calls_v5 (
  call_id TEXT PRIMARY KEY REFERENCES trial_calls(id) ON DELETE RESTRICT,
  pass_id TEXT NOT NULL REFERENCES trial_passes(id),
  reserved INTEGER NOT NULL CHECK(reserved>0)
);
INSERT INTO trial_paid_ink_calls_v5 SELECT * FROM trial_paid_ink_calls;
DROP TABLE trial_paid_ink_calls;
ALTER TABLE trial_paid_ink_calls_v5 RENAME TO trial_paid_ink_calls;
CREATE INDEX IF NOT EXISTS trial_paid_ink_calls_pass ON trial_paid_ink_calls(pass_id);
