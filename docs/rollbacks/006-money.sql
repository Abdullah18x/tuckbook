-- Undoes step 6 in src/db/migrations.ts. This deletes all accounts, spending,
-- debts and exchange rates, so save a backup from Settings first.
-- Run it in one transaction, on a copy of the database first.
DROP TABLE rates;
DROP TABLE debts;
DROP TABLE spending;
DROP TABLE accounts;
DELETE FROM settings WHERE key IN ('main_currency', 'rates_set_on', 'last_backup_on');
PRAGMA user_version = 5;
