-- Steps walked (September 2026). Additive only.
--
-- One count a day, set rather than added to: the phone or the watch counted them, the app
-- is told the total. A day with no count has no row.
CREATE TABLE IF NOT EXISTS steps (
  date   TEXT PRIMARY KEY,
  count  INTEGER NOT NULL
);
