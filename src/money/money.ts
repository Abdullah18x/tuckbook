import type { AccountColor } from '@/money/colors';
import { formatMoney } from '@/money/currencies';
import type { RangeChoice } from '@/money/range';
import type { Reminder } from '@/planner/reminders';
import { type DateKey, toDate } from '@/tasks/schedule';

export type AccountInput = {
  name: string;
  currency: string;
  /** What the account held before anything recorded here. */
  opening: number;
  color: AccountColor;
};
export type Account = AccountInput & {
  id: number;
  /** The day the account was added here. */
  openedOn: DateKey;
  balance: number;
  hasEntries: boolean;
};

/** What money goes out on. */
export const categories = [
  { value: 'food', label: 'Food' },
  { value: 'travel', label: 'Travel' },
  { value: 'study', label: 'Study' },
  { value: 'going-out', label: 'Going out' },
  { value: 'other', label: 'Other' },
] as const;
/** Where money comes in from. */
export const sources = [
  { value: 'pay', label: 'Pay' },
  { value: 'family', label: 'Family' },
  { value: 'grant', label: 'Grant or loan' },
  { value: 'refund', label: 'Refund' },
  { value: 'other', label: 'Other' },
] as const;
export type Category = (typeof categories)[number]['value'];
export type Source = (typeof sources)[number]['value'];

export const categoryLabel = (value: string) =>
  value === 'loan' ? 'Loans and debts' : [...categories, ...sources].find((category) => category.value === value)?.label ?? 'Other';

export type TransactionInput = {
  accountId: number;
  direction: 'in' | 'out';
  /** Always above zero, in the account's currency. */
  amount: number;
  date: DateKey;
  title: string;
  /** 'loan' for money moved by a debt. */
  category: Category | Source | 'loan';
};
export type Transaction = TransactionInput & { id: number };

export type DebtInput = {
  /** 'owe' when the student owes someone, 'owed' when someone owes them. */
  direction: 'owe' | 'owed';
  person: string;
  amount: number;
  currency: string;
  reason: string;
  remindOn: DateKey | null;
  settledOn: DateKey | null;
  /** The account that changed when the debt started, or null to leave every balance alone. */
  startAccount: number | null;
  /** The same for when it was settled. */
  settleAccount: number | null;
};
export type Debt = DebtInput & {
  id: number;
  /** The money in or out made in those accounts. */
  startEntry: number | null;
  settleEntry: number | null;
};

export type MoneyData = {
  accounts: Account[];
  /** Newest first. */
  transactions: Transaction[];
  debts: Debt[];
  /** The dates every graph covers. */
  range: RangeChoice;
  lastBackupOn: DateKey | null;
};

export const debtTitle = ({ direction, person }: DebtInput) =>
  direction === 'owe' ? `You owe ${person}` : `${person} owes you`;

/** What a debt does to an account, when it starts and again when it is settled. */
export function debtEntry({ direction, person }: DebtInput, step: 'start' | 'settle') {
  const lent = direction === 'owed';
  if (step === 'start') {
    return lent
      ? ({ direction: 'out', title: `Lent to ${person}` } as const)
      : ({ direction: 'in', title: `Borrowed from ${person}` } as const);
  }
  return lent
    ? ({ direction: 'in', title: `${person} paid you back` } as const)
    : ({ direction: 'out', title: `Paid back ${person}` } as const);
}

/** Reminders to settle up go off at 9 in the morning. */
export const DEBT_REMINDER_TIME = '09:00';

export const planDebtReminders = (debts: (DebtInput & { id: number })[], now: Date): Reminder[] =>
  debts.flatMap((debt) => {
    if (!debt.remindOn || debt.settledOn) return [];
    const date = toDate(debt.remindOn, DEBT_REMINDER_TIME);
    if (date <= now) return [];
    return {
      id: `debt-${debt.id}-${date.getTime()}`,
      title: `${debtTitle(debt)} ${formatMoney(debt.amount, debt.currency)}`,
      body: debt.reason || 'Time to settle up.',
      date,
      day: debt.remindOn,
    };
  });
