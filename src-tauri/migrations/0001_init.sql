-- Aura's record, one table per kind of entry.
--
-- The app keeps its working copy in memory (the Zustand store) and writes each change here
-- as rows: the store is immutable, so only the slices and keys that changed are compared
-- and written (`src/db/rows.ts`). Lists that keep an order — habits, topics, a day's
-- meals — carry a `sort`. Nested structures that are only ever read whole (a
-- workout's exercises and sets, a plan's exercise list) are JSON text.

CREATE TABLE IF NOT EXISTS habits (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  type      TEXT NOT NULL CHECK (type IN ('check', 'count')),
  target    REAL NOT NULL,
  unit      TEXT NOT NULL DEFAULT '',
  step      REAL NOT NULL DEFAULT 1,
  days      TEXT NOT NULL,            -- JSON array, JS getDay(): 0 = Sunday … 6 = Saturday
  created   TEXT NOT NULL,            -- 'YYYY-MM-DD'
  category  TEXT NOT NULL,
  per_week  INTEGER,                  -- "times a week, any days"; NULL for set days
  archived  INTEGER NOT NULL DEFAULT 0,
  sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS habit_logs (
  date      TEXT NOT NULL,
  habit_id  TEXT NOT NULL,
  value     REAL NOT NULL,
  PRIMARY KEY (date, habit_id)
);

CREATE TABLE IF NOT EXISTS focus_log (
  date      TEXT PRIMARY KEY,
  minutes   REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS topics (
  id        TEXT PRIMARY KEY,
  subject   TEXT NOT NULL,
  name      TEXT NOT NULL,
  status    TEXT NOT NULL,
  minutes   REAL NOT NULL DEFAULT 0,
  created   TEXT NOT NULL,
  done_on   TEXT,
  sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meals (
  id        TEXT PRIMARY KEY,
  date      TEXT NOT NULL,
  label     TEXT NOT NULL DEFAULT '',
  kcal      REAL NOT NULL,
  sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS burns (
  id        TEXT PRIMARY KEY,
  date      TEXT NOT NULL,
  label     TEXT NOT NULL DEFAULT '',
  kcal      REAL NOT NULL,
  sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS weights (
  date      TEXT PRIMARY KEY,
  kg        REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises (
  id        TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  muscle    TEXT NOT NULL,
  sort      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS programs (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  exercise_ids  TEXT NOT NULL,        -- JSON array
  sort          INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS workouts (
  id        TEXT PRIMARY KEY,
  date      TEXT NOT NULL,
  name      TEXT NOT NULL,
  saved_at  INTEGER NOT NULL,
  exercises TEXT NOT NULL             -- JSON: [{ exerciseId, sets: [{ kg, reps }] }]
);

CREATE TABLE IF NOT EXISTS days (
  date      TEXT PRIMARY KEY,
  rating    INTEGER NOT NULL,
  text      TEXT NOT NULL DEFAULT '',
  closed_at INTEGER NOT NULL
);

-- Single values: since, the active topic, the open workout, the sample flag. JSON values.
CREATE TABLE IF NOT EXISTS meta (
  key       TEXT PRIMARY KEY,
  value     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS habit_logs_habit ON habit_logs (habit_id);
CREATE INDEX IF NOT EXISTS meals_date ON meals (date);
CREATE INDEX IF NOT EXISTS burns_date ON burns (date);
CREATE INDEX IF NOT EXISTS workouts_date ON workouts (date);
