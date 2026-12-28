-- Undoes step 10 in src/db/migrations.ts. This deletes all notes, meals and
-- groceries, so save a backup from Settings first.
-- Run it in one transaction, on a copy of the database first.
DROP TABLE groceries;
DROP TABLE meals;
DROP TABLE notes;
PRAGMA user_version = 9;
