import { formatMoney } from '@/money/currencies';
import type { Account, Transaction } from '@/money/money';
import { addMonths, type DateRange } from '@/money/range';
import { addDays, type DateKey, toDate } from '@/tasks/schedule';

export type CurrencyGroup = { currency: string; total: number; accounts: Account[] };

/** Accounts together with others in the same currency. Different currencies are never added up. */
export function groupByCurrency(accounts: readonly Account[]): CurrencyGroup[] {
  const groups = new Map<string, CurrencyGroup>();
  for (const account of accounts) {
    const group = groups.get(account.currency) ?? { currency: account.currency, total: 0, accounts: [] };
    group.accounts.push(account);
    group.total += account.balance;
    groups.set(account.currency, group);
  }
  return [...groups.values()];
}

export const within = (transactions: readonly Transaction[], { from, to }: DateRange) =>
  transactions.filter(({ date }) => date >= from && date <= to);

export type Flow = { in: number; out: number };

export function sumFlow(transactions: readonly Transaction[]): Flow {
  const flow: Flow = { in: 0, out: 0 };
  for (const { direction, amount } of transactions) flow[direction] += amount;
  return flow;
}

export const daysBetween = (from: DateKey, to: DateKey) =>
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);

/** Splits dates into bars: days, weeks, months or years, counted from the first day. */
export function splitRange({ from, to }: DateRange): DateRange[] {
  const days = daysBetween(from, to) + 1;
  const startOf =
    days <= 14
      ? (index: number) => addDays(from, index)
      : days <= 100
        ? (index: number) => addDays(from, index * 7)
        : days <= 740
          ? (index: number) => addMonths(from, index)
          : (index: number) => addMonths(from, index * 12);
  const parts: DateRange[] = [];
  for (let index = 0; startOf(index) <= to; index++) {
    const end = addDays(startOf(index + 1), -1);
    parts.push({ from: startOf(index), to: end < to ? end : to });
  }
  return parts;
}

export type BalanceHistory = {
  /** The first day shown. */
  from: DateKey;
  /** What the accounts held before that day's money in and out. */
  start: number;
  /** What they held at the end of each day, with the total in and out since the start. */
  days: { day: DateKey; balance: number; change: number }[];
};

/**
 * What the accounts held together, day by day. All must share a currency. It starts when
 * the first account does and stops at today, so nothing is guessed. Null if that leaves no days.
 */
export function balanceHistory(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  { from, to }: DateRange,
  today: DateKey,
): BalanceHistory | null {
  const opened = new Map(accounts.map(({ id, openedOn }) => [id, openedOn]));
  const changes = new Map<DateKey, number>();
  const add = (map: Map<DateKey, number>, day: DateKey, amount: number) => map.set(day, (map.get(day) ?? 0) + amount);
  for (const { accountId, direction, amount, date } of transactions) {
    const start = opened.get(accountId);
    if (start === undefined) continue;
    // Someone can add spending from before they added the account.
    if (date < start) opened.set(accountId, date);
    add(changes, date, direction === 'in' ? amount : -amount);
  }
  const openings = new Map<DateKey, number>();
  for (const { id, opening, openedOn } of accounts) add(openings, opened.get(id) ?? openedOn, opening);

  const first = [...opened.values()].sort()[0];
  const last = to < today ? to : today;
  if (first === undefined) return null;
  const begin = from > first ? from : first;
  if (begin > last) return null;

  let start = 0;
  for (const [day, amount] of changes) if (day < begin) start += amount;
  for (const [day, amount] of openings) if (day <= begin) start += amount;

  const days: BalanceHistory['days'] = [];
  let balance = start;
  let change = 0;
  for (let day = begin; day <= last; day = addDays(day, 1)) {
    if (day > begin) balance += openings.get(day) ?? 0;
    balance += changes.get(day) ?? 0;
    change += changes.get(day) ?? 0;
    days.push({ day, balance, change });
  }
  return { from: begin, start, days };
}

/** Totals for each key, largest first. */
export function totalBy(transactions: readonly Transaction[], keyOf: (item: Transaction) => string) {
  const totals = new Map<string, number>();
  for (const item of transactions) totals.set(keyOf(item), (totals.get(keyOf(item)) ?? 0) + item.amount);
  return [...totals].map(([key, total]) => ({ key, total })).sort((a, b) => b.total - a.total);
}

/** With a plus or minus sign, such as '+£200.00'. */
export const formatChange = (amount: number, currency: string) =>
  `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${formatMoney(Math.abs(amount), currency)}`;
