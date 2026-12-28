-- Undoes step 11 in src/db/migrations.ts. Notes keep their words, with lists as plain
-- lines, but lose bold, italic and other formatting.
-- Run it in one transaction, on a copy of the database first.
ALTER TABLE notes DROP COLUMN html;
PRAGMA user_version = 10;
