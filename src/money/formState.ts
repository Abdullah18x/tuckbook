import { type AccountColor, nextColor } from '@/money/colors';
import { getCurrency, parseMoney, toMoneyInput } from '@/money/currencies';
import {
  type Account,
  type AccountInput,
  categories,
  type Category,
  type Debt,
  type DebtInput,
  type Source,
  sources,
  type Transaction,
  type TransactionInput,
} from '@/money/money';
import { addDays, type DateKey } from '@/tasks/schedule';

const amountError = (currency: string) => {
  const { digits } = getCurrency(currency);
  return `Enter an amount, such as ${digits === 0 ? '1250' : (12.5).toFixed(digits)}.`;
};

export type EntryMode = TransactionInput['direction'] | DebtInput['direction'];
export const isTransaction = (mode: EntryMode) => mode === 'in' || mode === 'out';
export type RemindChoice = 'none' | 'week' | 'day';

/** One form covers money in, money out and debts. */
export type EntryState = {
  mode: EntryMode;
  amount: string;
  title: string;
  date: DateKey;
  /** For money out. */
  category: Category;
  /** For money in. */
  source: Source;
  accountId: number | null;
  person: string;
  reason: string;
  currency: string;
  remind: RemindChoice;
  /** The day for 'day'. */
  remindOn: DateKey;
  settled: boolean;
  /** The accounts a debt changes, or null for none. */
  startAccount: number | null;
  settleAccount: number | null;
};

export type EntryErrors = Partial<Record<'amount' | 'date' | 'account' | 'person', string>>;
export type EntryResult = { kind: 'transaction'; item: TransactionInput } | { kind: 'debt'; item: DebtInput };

export const newEntryState = (
  mode: EntryMode,
  today: DateKey,
  { accounts, transactions }: { accounts: Account[]; transactions: Transaction[] },
): EntryState => {
  // Most people pay from the same account, so start with the last one used.
  const latest = transactions.reduce<Transaction | null>((last, item) => (last && last.id > item.id ? last : item), null);
  const account = accounts.find(({ id }) => id === latest?.accountId) ?? accounts[0];
  return {
    mode,
    amount: '',
    title: '',
    date: today,
    category: 'food',
    source: 'pay',
    accountId: account?.id ?? null,
    person: '',
    reason: '',
    currency: account?.currency ?? 'USD',
    remind: 'none',
    remindOn: addDays(today, 7),
    settled: false,
    startAccount: account?.id ?? null,
    settleAccount: null,
  };
};

/** Only an account in the debt's own currency can change with it. */
export const accountsFor = (accounts: Account[], currency: string) =>
  accounts.filter((account) => account.currency === currency);

/** Moves the debt to accounts in the new currency, unless the student chose to leave balances alone. */
export function withCurrency(state: EntryState, accounts: Account[], currency: string): EntryState {
  if (currency === state.currency) return state;
  const skipped = state.startAccount === null && accountsFor(accounts, state.currency).length > 0;
  const startAccount = skipped ? null : (accountsFor(accounts, currency)[0]?.id ?? null);
  return { ...state, currency, startAccount, settleAccount: state.settleAccount === null ? null : startAccount };
}

/** Settling suggests the account the debt started with. */
export const withSettled = (state: EntryState, settled: boolean): EntryState =>
  settled === state.settled ? state : { ...state, settled, settleAccount: settled ? state.startAccount : null };

export const editTransactionState = (base: EntryState, item: Transaction, currency: string): EntryState => ({
  ...base,
  mode: item.direction,
  amount: toMoneyInput(item.amount, currency),
  title: item.title,
  date: item.date,
  category: categories.find(({ value }) => value === item.category)?.value ?? 'other',
  source: sources.find(({ value }) => value === item.category)?.value ?? 'other',
  accountId: item.accountId,
});

export const editDebtState = (base: EntryState, item: Debt): EntryState => ({
  ...base,
  mode: item.direction,
  amount: toMoneyInput(item.amount, item.currency),
  person: item.person,
  reason: item.reason,
  currency: item.currency,
  remind: item.remindOn ? 'day' : 'none',
  remindOn: item.remindOn ?? base.remindOn,
  settled: item.settledOn !== null,
  startAccount: item.startAccount,
  settleAccount: item.settleAccount,
});

export function readEntry(
  state: EntryState,
  accounts: Account[],
  today: DateKey,
  settledOn: DateKey | null = null,
): { result: EntryResult | null; errors: EntryErrors } {
  const errors: EntryErrors = {};
  const account = accounts.find((item) => item.id === state.accountId);
  const currency = isTransaction(state.mode) ? (account?.currency ?? state.currency) : state.currency;
  const amount = parseMoney(state.amount, currency);
  if (!amount || amount < 0) errors.amount = amountError(currency);

  if (state.mode === 'in' || state.mode === 'out') {
    if (!account) errors.account = 'Choose an account.';
    if (state.date > today) errors.date = 'Pick today or an earlier day.';
    if (!amount || !account || Object.keys(errors).length > 0) return { result: null, errors };
    const item = {
      accountId: account.id,
      direction: state.mode,
      amount,
      date: state.date,
      title: state.title.trim(),
      category: state.mode === 'in' ? state.source : state.category,
    };
    return { result: { kind: 'transaction', item }, errors };
  }

  const person = state.person.trim();
  if (!person) errors.person = 'Add a name.';
  if (!amount || Object.keys(errors).length > 0) return { result: null, errors };
  const usable = (id: number | null) => accountsFor(accounts, currency).find((option) => option.id === id)?.id ?? null;
  const item: DebtInput = {
    direction: state.mode,
    person,
    amount,
    currency,
    reason: state.reason.trim(),
    remindOn: state.remind === 'none' ? null : state.remind === 'week' ? addDays(today, 7) : state.remindOn,
    settledOn: state.settled ? (settledOn ?? today) : null,
    startAccount: usable(state.startAccount),
    settleAccount: state.settled ? usable(state.settleAccount) : null,
  };
  return { result: { kind: 'debt', item }, errors };
}

export type AccountState = { name: string; balance: string; currency: string; color: AccountColor };
export type AccountErrors = Partial<Record<'name' | 'balance', string>>;

export const newAccountState = (accounts: Account[]): AccountState => ({
  name: '',
  balance: '',
  currency: accounts[0]?.currency ?? 'USD',
  color: nextColor(accounts),
});

export const editAccountState = ({ name, balance, currency, color }: Account): AccountState => ({
  name,
  balance: toMoneyInput(balance, currency),
  currency,
  color,
});

export function readAccount(
  state: AccountState,
  saved?: Account,
): { item: AccountInput | null; errors: AccountErrors } {
  const errors: AccountErrors = {};
  const name = state.name.trim();
  // An account can start empty, or below zero for an overdraft.
  const balance = state.balance.trim() === '' ? 0 : parseMoney(state.balance, state.currency);
  if (!name) errors.name = 'Add a name for this account.';
  if (balance === undefined) errors.balance = amountError(state.currency);
  if (balance === undefined || !name) return { item: null, errors };
  // Changing the balance moves the opening amount, so everything recorded stays as it is.
  const recorded = saved ? saved.balance - saved.opening : 0;
  return { item: { name, currency: state.currency, opening: balance - recorded, color: state.color }, errors };
}
