import { DAY_MINUTES } from '@/tasks/schedule';

export type RemindUnit = 'minutes' | 'hours' | 'days';

/** What the "Remind me" part of a form holds. */
export type RemindState = {
  /** A preset number of minutes such as '10', or 'off' or 'custom'. */
  remind: string;
  remindAmount: string;
  remindUnit: RemindUnit;
};

export const MAX_LEAD_DAYS = 30;
export const REMIND_ERROR = `Enter a whole number, up to ${MAX_LEAD_DAYS} days before.`;
const unitMinutes: Record<RemindUnit, number> = { minutes: 1, hours: 60, days: DAY_MINUTES };

/** Fills the form from saved minutes. Anything that is not a preset opens under Custom. */
export function toRemindState(minutes: number | null, presets: readonly number[]): RemindState {
  const custom = minutes !== null && !presets.includes(minutes);
  const amount = custom ? minutes : 120;
  const remindUnit: RemindUnit =
    amount % unitMinutes.days === 0 ? 'days' : amount % unitMinutes.hours === 0 ? 'hours' : 'minutes';
  return {
    remind: custom ? 'custom' : minutes === null ? 'off' : String(minutes),
    remindAmount: String(amount / unitMinutes[remindUnit]),
    remindUnit,
  };
}

/** Minutes before, null for no reminder, or undefined if the custom value is unusable. */
export function readRemind(state: RemindState): number | null | undefined {
  if (state.remind === 'off') return null;
  if (state.remind !== 'custom') return Number(state.remind);
  if (!/^\d{1,5}$/.test(state.remindAmount.trim())) return undefined;
  const minutes = Number(state.remindAmount) * unitMinutes[state.remindUnit];
  return minutes >= 1 && minutes <= MAX_LEAD_DAYS * DAY_MINUTES ? minutes : undefined;
}
