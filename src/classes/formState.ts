import { toMinutes } from '@/classes/layout';
import {
  type ClassInput,
  type ClassItem,
  type ClassSession,
  weeksBetween,
} from '@/classes/schedule';
import { readRemind, REMIND_ERROR, type RemindState, toRemindState } from '@/planner/remindState';
import { addDays, type DateKey, weekdayIndex, weekStart } from '@/tasks/schedule';
import type { Pastel } from '@/theme/tokens';

export type ClassRepeat = 'weekly' | 'interval' | 'custom';

export type ClassFormState = RemindState & {
  title: string;
  repeat: ClassRepeat;
  /** Weeks between repeats, for 'interval'. */
  weeks: number;
  /** For 'interval': how many weeks from now the class is next on, below `weeks`. */
  weeksAway: number;
  /** Sessions on weekdays, for 'weekly' and 'interval'. */
  weekly: ClassSession[];
  /** Sessions on dates, for 'custom'. Kept apart so switching back loses nothing. */
  dated: ClassSession[];
  color: Pastel;
};

export type ClassErrors = Partial<Record<'title' | 'sessions' | 'remind', string>>;

export const CLASS_REMINDERS = [5, 10, 30];
export const MAX_WEEKS = 8;

const firstTimes = { time: '09:00', endTime: '10:00', room: '' };

/** `day` is the one open in the timetable. */
export const newClassState = (day: DateKey): ClassFormState => ({
  title: '',
  repeat: 'weekly',
  weeks: 2,
  weeksAway: 0,
  weekly: [{ day: weekdayIndex(day), ...firstTimes }],
  dated: [],
  color: 'sky',
  ...toRemindState(10, CLASS_REMINDERS),
});

export function editClassState(item: ClassItem, today: DateKey): ClassFormState {
  const custom = item.repeatWeeks === 0;
  const weeks = item.repeatWeeks > 1 ? item.repeatWeeks : 2;
  const passed = weeksBetween(item.startDate, today) % weeks;
  return {
    title: item.title,
    repeat: custom ? 'custom' : item.repeatWeeks === 1 ? 'weekly' : 'interval',
    weeks,
    weeksAway: item.repeatWeeks > 1 ? (weeks - passed) % weeks : 0,
    weekly: custom ? [] : item.sessions,
    dated: custom ? item.sessions : [],
    color: item.color,
    ...toRemindState(item.remindMinutes, CLASS_REMINDERS),
  };
}

/** Adds a day, or takes it away. A new one copies the time and room of the last in the list. */
export function toggleSession(sessions: ClassSession[], day: number | DateKey): ClassSession[] {
  if (sessions.some((session) => session.day === day)) {
    return sessions.filter((session) => session.day !== day);
  }
  const added = { ...(sessions.at(-1) ?? firstTimes), day };
  return [...sessions, added].sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** Moves the end along with the start, so the class keeps its length. */
export function withStart(session: ClassSession, time: string): ClassSession {
  const length = toMinutes(session.endTime) - toMinutes(session.time);
  if (length <= 0) return { ...session, time };
  const end = Math.min(toMinutes(time) + length, 23 * 60 + 59);
  const pad = (value: number) => String(value).padStart(2, '0');
  return { ...session, time, endTime: `${pad(Math.floor(end / 60))}:${pad(end % 60)}` };
}

export const endsTooEarly = (session: ClassSession) => session.endTime <= session.time;

/** Changes the interval, keeping the next week within it. */
export const withWeeks = (state: ClassFormState, weeks: number): ClassFormState => ({
  ...state,
  weeks,
  weeksAway: Math.min(state.weeksAway, weeks - 1),
});

/** The first week of a repeating class. An unchanged pattern keeps its start, so past weeks stay right. */
function firstMonday(weeksAway: number, repeatWeeks: number, today: DateKey, saved?: ClassItem) {
  const monday = addDays(weekStart(today), 7 * weeksAway);
  const unchanged =
    saved?.repeatWeeks === repeatWeeks &&
    saved.startDate <= monday &&
    weeksBetween(saved.startDate, monday) % repeatWeeks === 0;
  return unchanged ? saved.startDate : monday;
}

export function readClassForm(
  state: ClassFormState,
  today: DateKey,
  saved?: ClassItem,
): { item: ClassInput | null; errors: ClassErrors } {
  const errors: ClassErrors = {};
  const title = state.title.trim();
  const remindMinutes = readRemind(state);
  const custom = state.repeat === 'custom';
  const sessions = (custom ? state.dated : state.weekly).map((session) => ({
    ...session,
    room: session.room.trim(),
  }));
  if (!title) errors.title = 'Add a name for this routine.';
  if (sessions.length === 0) errors.sessions = custom ? 'Pick at least one date.' : 'Pick at least one day.';
  else if (sessions.some(endsTooEarly)) errors.sessions = 'Check the times above.';
  if (remindMinutes === undefined) errors.remind = REMIND_ERROR;
  if (remindMinutes === undefined || Object.keys(errors).length > 0) return { item: null, errors };

  const repeatWeeks = custom ? 0 : state.repeat === 'weekly' ? 1 : state.weeks;
  const weeksAway = state.repeat === 'interval' ? state.weeksAway : 0;
  return {
    item: {
      title,
      repeatWeeks,
      startDate: custom ? String(sessions[0].day) : firstMonday(weeksAway, repeatWeeks, today, saved),
      sessions,
      remindMinutes,
      color: state.color,
    },
    errors,
  };
}
