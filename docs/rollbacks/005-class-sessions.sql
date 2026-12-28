-- Undoes step 5 in src/db/migrations.ts, putting back the step 4 classes table.
-- The old table holds one time and room per class, so a class with several
-- sessions becomes one class per session. Intervals over two weeks become two.
-- Run it in one transaction, on a copy of the database first.
CREATE TABLE classes_old (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT '',
  days INTEGER NOT NULL CHECK (days BETWEEN 0 AND 127),
  start_date TEXT NOT NULL,
  repeat_weeks INTEGER NOT NULL CHECK (repeat_weeks BETWEEN 0 AND 2),
  time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  remind_minutes INTEGER CHECK (remind_minutes >= 0),
  color TEXT NOT NULL,
  dates TEXT NOT NULL DEFAULT '',
  CHECK (end_time > time),
  CHECK ((repeat_weeks = 0) = (days = 0))
);
INSERT INTO classes_old
  (title, room, days, start_date, repeat_weeks, time, end_time, remind_minutes, color, dates)
SELECT c.title,
       s.value ->> 'room',
       CASE WHEN c.repeat_weeks = 0 THEN 0 ELSE 1 << (s.value ->> 'day') END,
       CASE WHEN c.repeat_weeks = 0 THEN s.value ->> 'day' ELSE c.start_date END,
       min(c.repeat_weeks, 2),
       s.value ->> 'time',
       s.value ->> 'endTime',
       c.remind_minutes,
       c.color,
       CASE WHEN c.repeat_weeks = 0 THEN s.value ->> 'day' ELSE '' END
  FROM classes c, json_each(c.sessions) s;
DROP TABLE classes;
ALTER TABLE classes_old RENAME TO classes;
PRAGMA user_version = 4;
