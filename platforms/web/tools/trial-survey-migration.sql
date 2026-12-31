CREATE TABLE IF NOT EXISTS trial_surveys (
  pass_id TEXT PRIMARY KEY NOT NULL REFERENCES trial_passes(id),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  improve TEXT NOT NULL CHECK(length(improve) BETWEEN 1 AND 1200),
  wish TEXT NOT NULL DEFAULT '' CHECK(length(wish)<=1200),
  created_at INTEGER NOT NULL,
  reward_day INTEGER NOT NULL
);
