-- Undoes step 7 in src/db/migrations.ts. Balances stay the same, but entries for
-- money coming in are folded into each account's opening amount and deleted, so
-- save a backup from Settings first.
-- Run it in one transaction, on a copy of the database first.
UPDATE accounts SET opening = opening + coalesce(
  (SELECT sum(amount) FROM transactions WHERE account_id = accounts.id AND direction = 'in'), 0);
DELETE FROM transactions WHERE direction = 'in';
ALTER TABLE transactions DROP COLUMN direction;
ALTER TABLE accounts DROP COLUMN opened_on;
DROP INDEX transactions_by_account;
ALTER TABLE transactions RENAME TO spending;
CREATE INDEX spending_by_account ON spending (account_id);
DELETE FROM settings WHERE key = 'money_range';
PRAGMA user_version = 6;
