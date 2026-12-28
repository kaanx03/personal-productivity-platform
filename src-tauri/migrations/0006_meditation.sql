-- Meditation (December 2026). Additive only.
--
-- Minutes sat, one total a day, added to by the timer on the Meditation page and put right
-- by hand there. A day with none has no row.
CREATE TABLE IF NOT EXISTS meditation_log (
  date     TEXT PRIMARY KEY,
  minutes  REAL NOT NULL
);
