-- Undoes step 9 in src/db/migrations.ts. The money in and out made by debts stays, so
-- balances do not change, but it is no longer tied to its debt.
-- Run it in one transaction, on a copy of the database first.
ALTER TABLE debts DROP COLUMN start_entry;
ALTER TABLE debts DROP COLUMN settle_entry;
PRAGMA user_version = 8;
