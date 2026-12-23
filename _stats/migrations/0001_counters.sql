CREATE TABLE visitors (
  id TEXT PRIMARY KEY NOT NULL,
  seen INTEGER NOT NULL,
  minute INTEGER NOT NULL DEFAULT -1,
  volume INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX visitors_seen ON visitors(seen);

CREATE TABLE learners (
  day INTEGER NOT NULL,
  visitor TEXT NOT NULL,
  PRIMARY KEY (day, visitor)
);

CREATE TABLE buckets (
  hour INTEGER NOT NULL,
  course TEXT NOT NULL,
  answers INTEGER NOT NULL,
  PRIMARY KEY (hour, course)
);

CREATE TABLE receipts (
  event TEXT PRIMARY KEY NOT NULL,
  visitor TEXT NOT NULL,
  seen INTEGER NOT NULL,
  hour INTEGER NOT NULL,
  day INTEGER NOT NULL,
  course TEXT NOT NULL,
  answers INTEGER NOT NULL
);

-- A replay still counts as a heartbeat, even if every receipt already exists.
CREATE TRIGGER mark_online BEFORE INSERT ON receipts
BEGIN
  INSERT INTO visitors(id, seen) VALUES (NEW.visitor, NEW.seen)
  ON CONFLICT(id) DO UPDATE SET seen = excluded.seen;
END;

-- Only a new receipt fires this trigger. Retries and concurrent tabs cannot
-- increment either the lifetime (-1) or hourly bucket a second time.
CREATE TRIGGER count_answers AFTER INSERT ON receipts
BEGIN
  UPDATE visitors SET
    minute = NEW.seen / 60000,
    volume = CASE WHEN minute = NEW.seen / 60000
      THEN volume + NEW.answers ELSE NEW.answers END
  WHERE id = NEW.visitor;

  INSERT INTO buckets(hour, course, answers)
  SELECT column1, NEW.course, NEW.answers FROM (VALUES (-1), (NEW.hour))
  WHERE (SELECT volume FROM visitors WHERE id = NEW.visitor) <= 600
  ON CONFLICT(hour, course) DO UPDATE SET answers = answers + excluded.answers;

  INSERT INTO learners(day, visitor)
  SELECT NEW.day, NEW.visitor WHERE NEW.hour >= NEW.day
    AND (SELECT volume FROM visitors WHERE id = NEW.visitor) <= 600
  ON CONFLICT(day, visitor) DO NOTHING;

  -- IDs start with a fixed-width millisecond timestamp. Keep receipts longer
  -- than the 48-hour replay window and keep all lifetime totals.
  DELETE FROM receipts WHERE event < CAST(NEW.seen - 176400000 AS TEXT);
  DELETE FROM learners WHERE day < NEW.day;
  DELETE FROM buckets WHERE hour BETWEEN 0 AND NEW.seen / 3600000 - 24;
END;

CREATE TRIGGER expire_visitors AFTER INSERT ON visitors
BEGIN
  DELETE FROM visitors WHERE seen < NEW.seen - 120000;
END;
