-- Install all three triggers before the backfill. Until the singleton exists, the
-- deployed worker still reads the original ledger and its writes are unaffected.
CREATE TABLE IF NOT EXISTS trial_pool_totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cost INTEGER NOT NULL CHECK (cost >= 0)
);
CREATE TRIGGER IF NOT EXISTS trial_pool_insert AFTER INSERT ON trial_calls BEGIN
  UPDATE trial_pool_totals SET cost=cost+NEW.cost WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS trial_pool_update AFTER UPDATE OF cost ON trial_calls BEGIN
  UPDATE trial_pool_totals SET cost=cost+NEW.cost-OLD.cost WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS trial_pool_delete AFTER DELETE ON trial_calls BEGIN
  UPDATE trial_pool_totals SET cost=cost-OLD.cost WHERE id=1;
END;
-- This single atomic statement includes any writes made before the rollup existed.
-- Idempotent: a second run leaves the existing, trigger-maintained total alone.
INSERT OR IGNORE INTO trial_pool_totals(id,cost)
SELECT 1,(SELECT COALESCE(SUM(cost),0) FROM trial_calls)
WHERE NOT EXISTS(SELECT 1 FROM trial_pool_totals WHERE id=1);
