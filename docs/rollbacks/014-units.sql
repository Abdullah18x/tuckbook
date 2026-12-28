-- Undoes step 14 in src/db/migrations.ts. Nothing is lost: each unit goes back into its amount.
-- Run it in one transaction, on a copy of the database first.
UPDATE groceries SET amount = trim(amount || ' ' || unit);
UPDATE stock SET amount = trim(amount || ' ' || unit);
ALTER TABLE groceries DROP COLUMN unit;
ALTER TABLE stock DROP COLUMN unit;
PRAGMA user_version = 13;
