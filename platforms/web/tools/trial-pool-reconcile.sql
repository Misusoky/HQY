-- Optional provider statement baseline, with a deliberately overlapping cutoff.
-- Install all triggers before inserting the singleton. Keeps individual calls intact.
CREATE TABLE IF NOT EXISTS trial_pool_reconciliation (
  id INTEGER PRIMARY KEY CHECK (id=1),
  cutoff_ms INTEGER NOT NULL,
  observed_ms INTEGER NOT NULL CHECK (observed_ms>=cutoff_ms),
  provider_micros INTEGER NOT NULL CHECK (provider_micros>=0),
  since_micros INTEGER NOT NULL CHECK (since_micros>=0)
);
CREATE TRIGGER IF NOT EXISTS trial_reconcile_insert AFTER INSERT ON trial_calls BEGIN
  UPDATE trial_pool_reconciliation SET since_micros=since_micros+NEW.cost WHERE id=1 AND NEW.created_at>=cutoff_ms;
END;
CREATE TRIGGER IF NOT EXISTS trial_reconcile_update AFTER UPDATE OF cost,created_at ON trial_calls BEGIN
  UPDATE trial_pool_reconciliation SET since_micros=since_micros+(CASE WHEN NEW.created_at>=cutoff_ms THEN NEW.cost ELSE 0 END)-(CASE WHEN OLD.created_at>=cutoff_ms THEN OLD.cost ELSE 0 END) WHERE id=1 AND (NEW.created_at>=cutoff_ms OR OLD.created_at>=cutoff_ms);
END;
CREATE TRIGGER IF NOT EXISTS trial_reconcile_delete AFTER DELETE ON trial_calls BEGIN
  UPDATE trial_pool_reconciliation SET since_micros=since_micros-OLD.cost WHERE id=1 AND OLD.created_at>=cutoff_ms;
END;
-- After verifying a dedicated provider statement, install the baseline with one bound statement:
-- INSERT OR IGNORE INTO trial_pool_reconciliation (id,cutoff_ms,observed_ms,provider_micros,since_micros)
-- SELECT 1, ?1, ?2, ?3, (SELECT COALESCE(SUM(cost),0) FROM trial_calls WHERE created_at>=?1)
-- WHERE NOT EXISTS(SELECT 1 FROM trial_pool_reconciliation WHERE id=1);
-- ?1 is the overlapping cutoff; ?2 the report observation time; ?3 verified and rounded-up CNY in millionths.
-- Never update provider_micros alone or clear individual call records to make totals match.
