-- Undoes step 8 in src/db/migrations.ts. Only the chosen account colors are lost.
-- Run it in one transaction, on a copy of the database first.
ALTER TABLE accounts DROP COLUMN color;
PRAGMA user_version = 7;
