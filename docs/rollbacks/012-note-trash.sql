-- Undoes step 12 in src/db/migrations.ts. Nothing is lost: notes in the trash go back
-- to the list.
-- Run it in one transaction, on a copy of the database first.
ALTER TABLE notes DROP COLUMN deleted_at;
PRAGMA user_version = 11;
