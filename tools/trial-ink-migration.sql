CREATE TABLE IF NOT EXISTS trial_ink_receipts (
  call_id TEXT PRIMARY KEY NOT NULL REFERENCES trial_calls(id) ON DELETE CASCADE,
  pass_id TEXT NOT NULL REFERENCES trial_passes(id),
  action_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  quote INTEGER NOT NULL CHECK (quote BETWEEN 0 AND 24000),
  hold INTEGER NOT NULL CHECK (hold>=0),
  settled INTEGER NOT NULL DEFAULT 0 CHECK (settled IN (0,1)),
  attempts TEXT NOT NULL DEFAULT '[]'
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
