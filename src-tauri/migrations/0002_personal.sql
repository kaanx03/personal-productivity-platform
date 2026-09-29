-- The person and the two logs added with them (September 2026). Additive only.
--
-- The profile, the sections a person uses, and the calorie goals are single values,
-- so they are `meta` rows (`profile`, `sections`, `goals`) and need no table.

-- A day of the cycle: flow 0 none · 1 spotting · 2 light · 3 medium · 4 heavy; symptoms as a
-- JSON array of names.
CREATE TABLE IF NOT EXISTS cycle_log (
  date      TEXT PRIMARY KEY,
  flow      INTEGER NOT NULL DEFAULT 0,
  symptoms  TEXT NOT NULL DEFAULT '[]'
);

-- Something given up. `since` is the start of the current run.
CREATE TABLE IF NOT EXISTS quits (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  since       TEXT NOT NULL,
  daily_cost  REAL,
  created     TEXT NOT NULL,
  sort        INTEGER NOT NULL DEFAULT 0
);

-- A run that ended with a slip, kept for the longest run and the count of attempts.
CREATE TABLE IF NOT EXISTS quit_resets (
  id        TEXT PRIMARY KEY,
  quit_id   TEXT NOT NULL,
  started   TEXT NOT NULL,
  ended     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS quit_resets_quit ON quit_resets (quit_id);
