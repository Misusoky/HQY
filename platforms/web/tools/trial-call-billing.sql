-- Add audit metadata for future requests. Old rows are intentionally untouched.
CREATE TABLE IF NOT EXISTS trial_call_billing (
  call_id TEXT PRIMARY KEY NOT NULL REFERENCES trial_calls(id) ON DELETE CASCADE,
  outcome TEXT NOT NULL CHECK (outcome IN ('metered','not_admitted','unresolved')),
  provider_id TEXT,
  provider_status INTEGER,
  at_ms INTEGER NOT NULL,
  price_band TEXT CHECK (price_band IN ('peak','off_peak')),
  cached_input INTEGER,
  uncached_input INTEGER,
  output INTEGER,
  cost_nano INTEGER CHECK (cost_nano >= 0)
);
