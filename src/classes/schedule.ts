import { type Reminder, upcomingReminders } from '@/planner/reminders';
import { addDays, type DateKey, weekdayIndex, weekStart } from '@/tasks/schedule';
import type { Pastel } from '@/theme/tokens';

/** One time a class is held. */
export type ClassSession = {
  /** A weekday for a repeating class, 0 for Monday to 6 for Sunday. Otherwise a date. */
  day: number | DateKey;
  /** 'HH:MM', 24-hour, on the same day. */
  time: string;
  endTime: string;
  room: string;
};

export type ClassInput = {
  title: string;
  /** Weeks between repeats, or 0 for a class held on its own list of dates. */
  repeatWeeks: number;
  /** The Monday a repeating class starts from, or the first date. */
  startDate: DateKey;
  /** In day order. */
  sessions: ClassSession[];
  remindMinutes: number | null;
  color: Pastel;
};

export type ClassItem = ClassInput & { id: number };

/** A class as it appears on one day. */
export type ClassEntry = Pick<ClassItem, 'id' | 'title' | 'color'> &
  Pick<ClassSession, 'time' | 'endTime' | 'room'>;

/** Whole weeks between the weeks two dates fall in. */
export function weeksBetween(from: DateKey, to: DateKey): number {
  // UTC days are always 24 hours, so clock changes cannot shift the count.
  const days = (Date.parse(weekStart(to)) - Date.parse(weekStart(from))) / 86_400_000;
  return Math.round(days / 7);
}

function isHeldOn(item: ClassInput, session: ClassSession, key: DateKey): boolean {
  if (item.repeatWeeks === 0) return session.day === key;
  return (
    key >= item.startDate &&
    session.day === weekdayIndex(key) &&
    weeksBetween(item.startDate, key) % item.repeatWeeks === 0
  );
}

/** The first day a session is held on or after `from`, or null if it is over. */
export function nextSession(item: ClassInput, session: ClassSession, from: DateKey): DateKey | null {
  if (typeof session.day === 'string') return session.day >= from ? session.day : null;
  let key = from > item.startDate ? from : item.startDate;
  for (let i = 0; i < 7 * item.repeatWeeks; i++, key = addDays(key, 1)) {
    if (isHeldOn(item, session, key)) return key;
  }
  return null;
}

export const classesOn = (classes: ClassItem[], key: DateKey): ClassEntry[] =>
  classes
    .flatMap((item) =>
      item.sessions
        .filter((session) => isHeldOn(item, session, key))
        .map(({ time, endTime, room }) => ({
          id: item.id,
          title: item.title,
          color: item.color,
          time,
          endTime,
          room,
        })),
    )
    .sort((a, b) => a.time.localeCompare(b.time) || a.id - b.id);

export const planClassReminders = (classes: ClassItem[], now: Date): Reminder[] =>
  classes.flatMap((item) =>
    item.sessions.flatMap((session) =>
      upcomingReminders(
        {
          id: `class-${item.id}`,
          title: item.title,
          time: session.time,
          remindMinutes: item.remindMinutes,
          place: session.room,
        },
        (from) => nextSession(item, session, from),
        now,
      ),
    ),
  );
