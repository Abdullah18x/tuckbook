import {
  addDays,
  type DateKey,
  DAY_MINUTES,
  formatTime,
  relativeDay,
  reminderTime,
  toDateKey,
} from '@/tasks/schedule';

export type Reminder = {
  id: string;
  title: string;
  body: string;
  /** When it goes off. */
  date: Date;
  /** The day it is about. */
  day: DateKey;
};

/** Repeating reminders are booked this far ahead and topped up whenever the app opens. */
const HORIZON_DAYS = 30;

export const isReminderId = (id: string) => /^(task|class|debt)-/.test(id);

type Source = {
  /** Such as 'task-4'. */
  id: string;
  title: string;
  time: string;
  remindMinutes: number | null;
  /** Added to the message, such as the notes of a routine. */
  place?: string;
};

/**
 * Reminders that have not gone off yet. `next` gives the first day it happens
 * on or after a date. The next one is always included, however far away it is.
 */
export function upcomingReminders(
  source: Source,
  next: (from: DateKey) => DateKey | null,
  now: Date,
): Reminder[] {
  if (source.remindMinutes === null) return [];
  const today = toDateKey(now);
  const last = addDays(today, HORIZON_DAYS + Math.ceil(source.remindMinutes / DAY_MINUTES));
  const reminders: Reminder[] = [];
  for (let day = next(today); day; day = next(addDays(day, 1))) {
    const date = reminderTime(source, day);
    if (day > last && reminders.length > 0) break;
    if (date && date > now) {
      const when = `${relativeDay(day, toDateKey(date))} at ${formatTime(source.time)}`;
      reminders.push({
        id: `${source.id}-${day}-${date.getTime()}`,
        title: source.title,
        body: source.place ? `${when}, ${source.place}` : when,
        date,
        day,
      });
    }
  }
  return reminders;
}

/** Phones limit how many can be booked, so keep the ones that come first. */
export const soonest = (reminders: Reminder[], limit: number) =>
  [...reminders].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, limit);
