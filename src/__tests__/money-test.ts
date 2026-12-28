import type { SQLiteDatabase } from 'expo-sqlite';
import * as store from '@/db/money';
import { migrate, migrations } from '@/db/migrations';
import { accountColors } from '@/money/colors';
import { currencies, currencySign, formatMoney, parseMoney, toMoneyInput } from '@/money/currencies';
import {
  editAccountState,
  editDebtState,
  editTransactionState,
  type EntryState,
  newAccountState,
  newEntryState,
  readAccount,
  readEntry,
  withCurrency,
  withSettled,
} from '@/money/formState';
import {
  type Account,
  type Debt,
  planDebtReminders,
  type Transaction,
} from '@/money/money';
import { toDate, toDateKey } from '@/tasks/schedule';

import { createTestDb, rollBackTo } from './test-db';

const TODAY = '2027-01-11';
const account = (over: Partial<Account> = {}): Account => ({
  id: 1,
  name: 'Current',
  currency: 'GBP',
  opening: 10000,
  color: 'green',
  balance: 10000,
  openedOn: TODAY,
  hasEntries: false,
  ...over,
});
const debt = (over: Partial<Debt> = {}): Debt => ({
  id: 1,
  direction: 'owe',
  person: 'Maya',
  amount: 1200,
  currency: 'GBP',
  reason: 'Pizza night',
  remindOn: '2027-01-18',
  settledOn: null,
  startAccount: null,
  settleAccount: null,
  startEntry: null,
  settleEntry: null,
  ...over,
});

describe('amounts', () => {
  it.each([
    ['12', 'GBP', 1200],
    ['12.5', 'GBP', 1250],
    ['12,50', 'EUR', 1250],
    ['.99', 'USD', 99],
    ['12.', 'USD', 1200],
    ['1,234', 'GBP', 123400],
    ['1,234.50', 'GBP', 123450],
    ['1.234,50', 'EUR', 123450],
    ['1 234,50', 'EUR', 123450],
    // Three digits after the dot can only be thousands here, never cents.
    ['1.234', 'EUR', 123400],
    ['1,00,000', 'INR', 10000000],
    ['0.29', 'GBP', 29],
    ['-20', 'GBP', -2000],
    ['1500', 'JPY', 1500],
    ['1,500', 'JPY', 1500],
    ['1.250', 'KWD', 1250],
  ])('reads %s %s', (text, currency, expected) => {
    expect(parseMoney(text, currency)).toBe(expected);
  });

  it.each([
    ['', 'GBP'],
    ['.', 'GBP'],
    ['abc', 'GBP'],
    ['1.2.3', 'GBP'],
    ['1,23,4', 'GBP'],
    ['1.5', 'JPY'],
    ['1e5', 'GBP'],
    ['99999999999999', 'GBP'],
  ])('refuses "%s" in %s', (text, currency) => {
    expect(parseMoney(text, currency)).toBeUndefined();
  });

  it('shows every currency and reads back what it fills in', () => {
    for (const { code } of currencies) {
      expect(formatMoney(123456, code)).toMatch(/\d/);
      expect(currencySign(code)).not.toBe('');
      expect(parseMoney(toMoneyInput(123456, code), code)).toBe(123456);
    }
    expect(formatMoney(1250, 'GBP')).toBe('£12.50');
    expect(formatMoney(1250, 'JPY')).toBe('¥1,250');
    expect(currencySign('EUR')).toBe('€');
  });
});

describe('debt reminders', () => {
  const now = toDate(TODAY, '12:00');

  it('goes off at 9 on the day', () => {
    expect(planDebtReminders([debt()], now)).toEqual([
      expect.objectContaining({
        title: 'You owe Maya £12.00',
        body: 'Pizza night',
        date: toDate('2027-01-18', '09:00'),
      }),
    ]);
    expect(planDebtReminders([debt({ direction: 'owed', reason: '' })], now)[0]).toMatchObject({
      title: 'Maya owes you £12.00',
      body: 'Time to settle up.',
    });
  });

  it('plans none once settled, passed or switched off', () => {
    const none = [debt({ settledOn: TODAY }), debt({ remindOn: TODAY }), debt({ remindOn: null })];
    expect(planDebtReminders(none, now)).toEqual([]);
  });
});

describe('money forms', () => {
  const accounts = [account(), account({ id: 2, currency: 'EUR' })];
  const lunch: Transaction = {
    id: 5,
    accountId: 2,
    direction: 'out',
    amount: 680,
    date: '2027-01-10',
    title: 'Lunch',
    category: 'food',
  };
  const wage: Transaction = { ...lunch, id: 4, direction: 'in', title: '', category: 'pay' };
  const base = newEntryState('out', TODAY, { accounts, transactions: [lunch, wage] });
  const read = (state: Partial<EntryState>) => readEntry({ ...base, ...state }, accounts, TODAY);

  it('starts each new account in a color of its own', () => {
    expect(newAccountState([]).color).toBe('green');
    expect(newAccountState([account(), account({ color: 'pink' })]).color).toBe('blue');
    const all = accountColors.map(({ value }) => account({ color: value }));
    expect(newAccountState([...all, account()]).color).toBe('blue');
  });

  it('starts with the account used last', () => {
    expect(base).toMatchObject({ accountId: 2, currency: 'EUR' });
    expect(newEntryState('owe', TODAY, { accounts, transactions: [] })).toMatchObject({ mode: 'owe', accountId: 1 });
  });

  it('reopens and saves without changing anything', () => {
    for (const { id, ...item } of [lunch, wage]) {
      const state = editTransactionState(base, { id, ...item }, 'EUR');
      expect(read(state).result).toEqual({ kind: 'transaction', item });
    }
    for (const saved of [debt(), debt({ direction: 'owed', remindOn: null, settledOn: '2027-01-02' })]) {
      const { id: debtId, startEntry, settleEntry, ...rest } = saved;
      expect(readEntry(editDebtState(base, saved), accounts, TODAY, saved.settledOn).result).toEqual({
        kind: 'debt',
        item: rest,
      });
    }
    const saved = account({ opening: 10000, balance: 9320, hasEntries: true });
    expect(readAccount(editAccountState(saved), saved).item).toEqual({
      name: 'Current',
      currency: 'GBP',
      opening: 10000,
      color: 'green',
    });
  });

  it('explains what is missing', () => {
    expect(read({ amount: '0', date: '2027-01-12', accountId: null }).errors).toEqual({
      amount: 'Enter an amount, such as 12.50.',
      date: 'Pick today or an earlier day.',
      account: 'Choose an account.',
    });
    expect(read({ mode: 'owe', amount: '-5' }).errors).toEqual({
      amount: 'Enter an amount, such as 12.50.',
      person: 'Add a name.',
    });
    expect(readAccount({ ...newAccountState([account({ currency: 'JPY' })]), balance: '1.5' }).errors).toEqual({
      name: 'Add a name for this account.',
      balance: 'Enter an amount, such as 1250.',
    });
  });

  it('works out a reminder in a week', () => {
    const { result } = read({ mode: 'owed', amount: '5', person: 'Sam', remind: 'week' });
    expect(result?.item).toMatchObject({ remindOn: '2027-01-18', settledOn: null });
  });

  it('only offers accounts in the currency of the debt', () => {
    expect(base.startAccount).toBe(2);
    const pounds = withCurrency({ ...base, mode: 'owed' }, accounts, 'GBP');
    expect(pounds.startAccount).toBe(1);
    // No account in dollars, then back to pounds, still suggests one.
    const dollars = withCurrency(pounds, accounts, 'USD');
    expect(dollars.startAccount).toBeNull();
    expect(withCurrency(dollars, accounts, 'GBP').startAccount).toBe(1);
    // Choosing to skip is remembered.
    expect(withCurrency({ ...pounds, startAccount: null }, accounts, 'EUR').startAccount).toBeNull();
    // Settling starts with the same choice.
    expect(withSettled(pounds, true).settleAccount).toBe(1);
    expect(withSettled({ ...pounds, startAccount: null }, true).settleAccount).toBeNull();
    expect(read({ mode: 'owe', amount: '5', person: 'Sam', currency: 'GBP', startAccount: 2 }).result?.item).toMatchObject({
      startAccount: null,
    });
  });

  it('corrects a balance without touching what is recorded', () => {
    const saved = account({ opening: 10000, balance: 9000 });
    expect(readAccount({ ...editAccountState(saved), balance: '150' }, saved).item?.opening).toBe(16000);
  });
});

describe('money storage', () => {
  let db: SQLiteDatabase;
  beforeEach(async () => {
    db = createTestDb();
    await migrate(db);
    await store.insertAccount(db, { name: 'Current', currency: 'GBP', opening: 10000, color: 'blue' }, TODAY);
    await store.insertAccount(db, { name: 'Savings', currency: 'EUR', opening: 5000, color: 'pink' }, TODAY);
  });
  const spend = (accountId: number, amount: number, date = TODAY) =>
    store.saveTransaction(db, { accountId, direction: 'out', amount, date, title: '', category: 'food' });

  it('keeps balances in step with spending', async () => {
    await spend(1, 680);
    await spend(1, 320, '2027-01-09');
    await spend(2, 100);
    let money = await store.loadMoney(db);
    expect(money.accounts.map(({ balance }) => balance)).toEqual([9000, 4900]);
    expect(money.transactions.map(({ id }) => id)).toEqual([3, 1, 2]);

    // Moving an entry to another account puts the amount back.
    const moved = { accountId: 2, amount: 680, date: TODAY, title: '', category: 'food' } as const;
    await store.saveTransaction(db, { ...moved, direction: 'out' }, 1);
    await store.deleteTransaction(db, 2);
    money = await store.loadMoney(db);
    expect(money.accounts.map(({ balance }) => balance)).toEqual([10000, 4220]);
    expect(money.accounts.map(({ hasEntries }) => hasEntries)).toEqual([false, true]);

    // Money in adds up instead, and renaming an account keeps its start day.
    await store.saveTransaction(db, { ...moved, accountId: 1, direction: 'in', category: 'pay' });
    await store.updateAccount(db, 1, { name: 'Main', currency: 'GBP', opening: 10000, color: 'teal' });
    money = await store.loadMoney(db);
    expect(money.accounts[0]).toMatchObject({ name: 'Main', color: 'teal', balance: 10680, openedOn: TODAY });
  });

  it('deletes an account with its entries only', async () => {
    await spend(1, 100);
    await spend(2, 100);
    await store.deleteAccount(db, 1);
    const money = await store.loadMoney(db);
    expect(money.accounts.map(({ id }) => id)).toEqual([2]);
    expect(money.transactions.map(({ accountId }) => accountId)).toEqual([2]);
  });

  it('saves, changes and deletes a debt', async () => {
    const { id, startEntry, settleEntry, ...item } = debt();
    await store.saveDebt(db, item, TODAY);
    expect(await store.loadDebts(db)).toEqual([debt()]);
    await store.saveDebt(db, { ...item, settledOn: TODAY }, TODAY, id);
    expect(await store.loadDebts(db)).toEqual([debt({ settledOn: TODAY })]);
    await store.deleteDebt(db, id);
    expect(await store.loadDebts(db)).toEqual([]);
  });

  it('moves money for a debt only in the chosen accounts', async () => {
    const { id, startEntry, settleEntry, ...item } = debt({ direction: 'owed', person: 'Sam', startAccount: 1 });
    const balances = async () => (await store.loadMoney(db)).accounts.map(({ balance }) => balance);
    await store.saveDebt(db, item, '2027-01-02');
    expect(await balances()).toEqual([8800, 5000]);
    const [lent] = (await store.loadMoney(db)).transactions;
    expect(lent).toMatchObject({ direction: 'out', title: 'Lent to Sam', category: 'loan', date: '2027-01-02' });

    // A new amount changes the same entry and keeps its day.
    await store.saveDebt(db, { ...item, amount: 2000 }, TODAY, id);
    expect((await store.loadMoney(db)).transactions).toEqual([{ ...lent, amount: 2000 }]);

    // Switching who owes whom turns the same entry around.
    await store.saveDebt(db, { ...item, direction: 'owe', amount: 2000 }, TODAY, id);
    expect(await balances()).toEqual([12000, 5000]);
    await store.saveDebt(db, { ...item, amount: 2000 }, TODAY, id);
    expect(await balances()).toEqual([8000, 5000]);

    const settled = { ...item, amount: 2000, settledOn: TODAY };
    await store.saveDebt(db, settled, TODAY, id);
    expect(await balances()).toEqual([8000, 5000]);
    await store.saveDebt(db, { ...settled, settleAccount: 1 }, TODAY, id);
    expect(await balances()).toEqual([10000, 5000]);
    expect((await store.loadDebts(db))[0]).toMatchObject({ startAccount: 1, settleAccount: 1 });

    // Not settled after all, then skipped altogether.
    await store.saveDebt(db, { ...item, amount: 2000, settleAccount: 1 }, TODAY, id);
    expect(await balances()).toEqual([8000, 5000]);
    await store.saveDebt(db, { ...item, startAccount: null }, TODAY, id);
    expect((await store.loadMoney(db)).transactions).toEqual([]);

    await store.saveDebt(db, { ...settled, settleAccount: 1 }, TODAY, id);
    await store.deleteDebt(db, id);
    expect((await store.loadMoney(db)).transactions).toEqual([]);
    expect(await balances()).toEqual([10000, 5000]);
  });

  it('adds borrowed money, and keeps the debt when its account is deleted', async () => {
    const { id, startEntry, settleEntry, ...item } = debt({ startAccount: 1 });
    await store.saveDebt(db, item, TODAY);
    expect((await store.loadMoney(db)).accounts[0].balance).toBe(11200);
    await store.deleteAccount(db, 1);
    expect(await store.loadDebts(db)).toEqual([debt()]);
  });

  it('keeps balances when debt links are rolled back', async () => {
    const { id, startEntry, settleEntry, ...item } = debt({ startAccount: 1 });
    await store.saveDebt(db, item, TODAY);
    await rollBackTo(db, 8);
    await migrate(db);
    const money = await store.loadMoney(db);
    expect(money.accounts[0].balance).toBe(11200);
    expect(money.debts).toEqual([debt()]);
  });

  it('remembers the dates for the graphs', async () => {
    expect((await store.loadMoney(db)).range).toEqual({ kind: 'monthly', day: 1 });
    await store.setRange(db, { kind: 'monthly', day: 20 });
    expect((await store.loadMoney(db)).range).toEqual({ kind: 'monthly', day: 20 });
  });
});

it('upgrades to money in and out, and back again, with the same balances', async () => {
  const db = createTestDb();
  await migrate(db, migrations.slice(0, 6));
  await db.execAsync(`INSERT INTO accounts (name, currency, opening) VALUES ('Current', 'GBP', 10000), ('New', 'EUR', 500);
    INSERT INTO spending (account_id, amount, date, category) VALUES (1, 700, '2026-12-03', 'food'), (1, 300, '2026-12-01', 'food');
    INSERT INTO debts (direction, person, amount, currency) VALUES ('owe', 'Maya', 1200, 'GBP');
    INSERT INTO rates VALUES ('EUR', 0.86);`);
  await migrate(db);
  const upgraded = await store.loadMoney(db);
  expect(upgraded.accounts).toMatchObject([
    { balance: 9000, color: 'green', openedOn: '2026-12-01' },
    { balance: 500, color: 'blue', openedOn: toDateKey(new Date()) },
  ]);
  expect(upgraded.transactions.map(({ direction }) => direction)).toEqual(['out', 'out']);

  await store.saveTransaction(db, { accountId: 1, direction: 'in', amount: 2500, date: TODAY, title: '', category: 'pay' });
  await rollBackTo(db, 6);
  expect(await db.getAllAsync('SELECT amount FROM spending ORDER BY id')).toEqual([{ amount: 700 }, { amount: 300 }]);
  expect(await db.getAllAsync('SELECT rate FROM rates')).toEqual([{ rate: 0.86 }]);
  await migrate(db);
  const again = await store.loadMoney(db);
  expect(again.accounts.map(({ balance }) => balance)).toEqual([11500, 500]);
  expect(again.debts).toEqual(upgraded.debts);
  await store.deleteAccount(db, 1);
  expect((await store.loadMoney(db)).transactions).toEqual([]);
});
