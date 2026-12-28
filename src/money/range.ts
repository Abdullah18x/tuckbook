import { addDays, type DateKey, daysInMonth, monthStart, toDate } from '@/tasks/schedule';

/** The dates the graphs cover, kept as a rule so it still fits tomorrow. */
export type RangeChoice =
  /** A month at a time, such as from the 20th to the 19th. */
  | { kind: 'monthly'; day: number }
  /** Up to and including today. */
  | { kind: 'last'; count: number; unit: 'weeks' | 'months' }
  | { kind: 'custom'; from: DateKey; to: DateKey };

/** Both days are included. */
export type DateRange = { from: DateKey; to: DateKey };

export const MAX_COUNT = 24;
const defaultRange: RangeChoice = { kind: 'monthly', day: 1 };

/** A day in the month `offset` months away. Short months use their last day. */
function dayInMonth(key: DateKey, offset: number, day: number): DateKey {
  const days = daysInMonth(monthStart(key, offset));
  return days[Math.min(day, days.length) - 1];
}

/** The same day some months away, or the last day of a shorter month. */
export const addMonths = (key: DateKey, months: number) => dayInMonth(key, months, toDate(key).getDate());

/** `back` steps to earlier periods. Periods never overlap or leave a gap. */
export function resolveRange(choice: RangeChoice, today: DateKey, back = 0): DateRange {
  if (choice.kind === 'custom') {
    const [from, to] = [choice.from, choice.to].sort();
    return { from, to };
  }
  if (choice.kind === 'monthly') {
    const month = (dayInMonth(today, 0, choice.day) <= today ? 0 : -1) - back;
    return {
      from: dayInMonth(today, month, choice.day),
      to: addDays(dayInMonth(today, month + 1, choice.day), -1),
    };
  }
  const { count, unit } = choice;
  const end = (periods: number) =>
    unit === 'weeks' ? addDays(today, -7 * count * periods) : addMonths(today, -count * periods);
  return { from: addDays(end(back + 1), 1), to: end(back) };
}

const isDay = (value: unknown): value is DateKey =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toDate(value).getTime());
const isWhole = (value: unknown, most: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= most;

/** Reads the saved choice. Anything unusable becomes this month. */
export function readRange(text: string | null): RangeChoice {
  try {
    const value = JSON.parse(text ?? 'null');
    if (value?.kind === 'monthly' && isWhole(value.day, 31)) return { kind: 'monthly', day: value.day };
    if (value?.kind === 'last' && isWhole(value.count, MAX_COUNT) && ['weeks', 'months'].includes(value.unit)) {
      return { kind: 'last', count: value.count, unit: value.unit };
    }
    if (value?.kind === 'custom' && isDay(value.from) && isDay(value.to)) {
      return { kind: 'custom', from: value.from, to: value.to };
    }
  } catch {
    // Falls through to the default.
  }
  return defaultRange;
}

/** Such as '20 Dec – 19 Jan', with years once the dates are far enough back to need them. */
export function formatRange({ from, to }: DateRange, today: DateKey): string {
  const year = from < addMonths(today, -11) || to > addMonths(today, 11) ? 'numeric' : undefined;
  const format = (key: DateKey) => toDate(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year });
  return from === to ? format(from) : `${format(from)} – ${format(to)}`;
}
