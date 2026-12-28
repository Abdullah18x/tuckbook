import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from '@/db/settings';
import {
  type Account,
  type AccountInput,
  type Debt,
  debtEntry,
  type DebtInput,
  type MoneyData,
  type Transaction,
  type TransactionInput,
} from '@/money/money';
import { type RangeChoice, readRange } from '@/money/range';
import type { DateKey } from '@/tasks/schedule';

const RANGE = 'money_range';
const LAST_BACKUP_ON = 'last_backup_on';

export const loadDebts = (db: SQLiteDatabase) =>
  db.getAllAsync<Debt>(
    `SELECT d.id, d.direction, d.person, d.amount, d.currency, d.reason,
            d.remind_on AS remindOn, d.settled_on AS settledOn,
            d.start_entry AS startEntry, started.account_id AS startAccount,
            d.settle_entry AS settleEntry, settled.account_id AS settleAccount
       FROM debts d
       LEFT JOIN transactions started ON started.id = d.start_entry
       LEFT JOIN transactions settled ON settled.id = d.settle_entry
      ORDER BY d.id DESC`,
  );

export async function loadMoney(db: SQLiteDatabase): Promise<MoneyData> {
  const accounts = await db.getAllAsync<Omit<Account, 'hasEntries'> & { entries: number }>(
    `SELECT a.id, a.name, a.currency, a.opening, a.color, a.opened_on AS openedOn,
            a.opening + coalesce(sum(CASE t.direction WHEN 'in' THEN t.amount ELSE -t.amount END), 0) AS balance,
            count(t.id) AS entries
       FROM accounts a LEFT JOIN transactions t ON t.account_id = a.id
      GROUP BY a.id ORDER BY a.id`,
  );
  const transactions = await db.getAllAsync<Transaction>(
    `SELECT id, account_id AS accountId, direction, amount, date, title, category
       FROM transactions ORDER BY date DESC, id DESC`,
  );
  return {
    accounts: accounts.map(({ entries, ...account }) => ({ ...account, hasEntries: entries > 0 })),
    transactions,
    debts: await loadDebts(db),
    range: readRange(await getSetting(db, RANGE)),
    lastBackupOn: await getSetting(db, LAST_BACKUP_ON),
  };
}

export async function insertAccount(db: SQLiteDatabase, item: AccountInput, today: DateKey) {
  await db.runAsync(
    'INSERT INTO accounts (name, currency, opening, color, opened_on) VALUES (?, ?, ?, ?, ?)',
    item.name,
    item.currency,
    item.opening,
    item.color,
    today,
  );
}

export async function updateAccount(db: SQLiteDatabase, id: number, item: AccountInput) {
  await db.runAsync(
    'UPDATE accounts SET name = ?, currency = ?, opening = ?, color = ? WHERE id = ?',
    item.name,
    item.currency,
    item.opening,
    item.color,
    id,
  );
}

/** Also deletes the account's money in and out. */
export async function deleteAccount(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM accounts WHERE id = ?', id);
}

/** Returns the entry's id. */
export async function saveTransaction(db: SQLiteDatabase, item: TransactionInput, id?: number): Promise<number> {
  const values = [item.accountId, item.direction, item.amount, item.date, item.title, item.category];
  if (id === undefined) {
    const { lastInsertRowId } = await db.runAsync(
      'INSERT INTO transactions (account_id, direction, amount, date, title, category) VALUES (?, ?, ?, ?, ?, ?)',
      ...values,
    );
    return lastInsertRowId;
  }
  await db.runAsync(
    `UPDATE transactions
        SET account_id = ?, direction = ?, amount = ?, date = ?, title = ?, category = ?
      WHERE id = ?`,
    ...values,
    id,
  );
  return id;
}

export async function deleteTransaction(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}

/** Also makes, changes or removes the money in and out that goes with the debt. */
export async function saveDebt(db: SQLiteDatabase, item: DebtInput, today: DateKey, id?: number) {
  await db.withTransactionAsync(async () => {
    const saved = id === undefined ? undefined : (await loadDebts(db)).find((debt) => debt.id === id);
    const sync = async (step: 'start' | 'settle', accountId: number | null, date: DateKey, entry: number | null = null) => {
      if (accountId === null) {
        if (entry !== null) await deleteTransaction(db, entry);
        return null;
      }
      const made = { ...debtEntry(item, step), accountId, amount: item.amount, date, category: 'loan' } as const;
      return saveTransaction(db, made, entry ?? undefined);
    };
    // Editing a debt later keeps the day the money first moved.
    const started = saved?.startEntry
      ? await db.getFirstAsync<{ date: DateKey }>('SELECT date FROM transactions WHERE id = ?', saved.startEntry)
      : null;
    const startEntry = await sync('start', item.startAccount, started?.date ?? today, saved?.startEntry);
    const settleAccount = item.settledOn ? item.settleAccount : null;
    const settleEntry = await sync('settle', settleAccount, item.settledOn ?? today, saved?.settleEntry);
    const values = [
      item.direction,
      item.person,
      item.amount,
      item.currency,
      item.reason,
      item.remindOn,
      item.settledOn,
      startEntry,
      settleEntry,
    ];
    if (id === undefined) {
      await db.runAsync(
        `INSERT INTO debts (direction, person, amount, currency, reason, remind_on, settled_on, start_entry, settle_entry)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ...values,
      );
    } else {
      await db.runAsync(
        `UPDATE debts
            SET direction = ?, person = ?, amount = ?, currency = ?, reason = ?, remind_on = ?, settled_on = ?,
                start_entry = ?, settle_entry = ?
          WHERE id = ?`,
        ...values,
        id,
      );
    }
  });
}

/** Also takes back the money in and out that went with the debt. */
export async function deleteDebt(db: SQLiteDatabase, id: number) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `DELETE FROM transactions WHERE id IN (
         SELECT start_entry FROM debts WHERE id = ? UNION SELECT settle_entry FROM debts WHERE id = ?)`,
      id,
      id,
    );
    await db.runAsync('DELETE FROM debts WHERE id = ?', id);
  });
}

export const setRange = (db: SQLiteDatabase, range: RangeChoice) => setSetting(db, RANGE, JSON.stringify(range));

export const setLastBackup = (db: SQLiteDatabase, day: DateKey) => setSetting(db, LAST_BACKUP_ON, day);
