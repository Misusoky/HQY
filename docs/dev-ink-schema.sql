-- Only hqy-trial-dev (Cloudflare Pages Preview), never the public trial database.
CREATE TABLE IF NOT EXISTS dev_ink_passes (id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS dev_ink_calls (
 id TEXT PRIMARY KEY, pass_id TEXT NOT NULL REFERENCES dev_ink_passes(id),
 ink_type TEXT NOT NULL CHECK(ink_type IN ('hui','songyan')), created_at INTEGER NOT NULL,
 outcome TEXT NOT NULL DEFAULT 'held', model TEXT, provider_id TEXT,
 input_tokens INTEGER, output_tokens INTEGER, cache_read INTEGER, cache_write INTEGER,
 charge INTEGER NOT NULL DEFAULT 0 CHECK(charge>=0)
);
CREATE INDEX IF NOT EXISTS dev_ink_calls_pass ON dev_ink_calls(pass_id);
CREATE INDEX IF NOT EXISTS dev_ink_calls_pass_date ON dev_ink_calls(pass_id,created_at);
