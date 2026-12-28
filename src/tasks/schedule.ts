/** Date keys are local calendar days, 'YYYY-MM-DD', so they sort and compare as text. */
export type DateKey = string;

export type Task = {
  id: number;
  title: string;
  startDate: DateKey;
  /** 'HH:MM', 24-hour. */
  time: string;
  /** Minutes before the task, or null for no reminder. */
  remindMinutes: number | null;
  /** One bit per weekday, Monday first. 0 means the task happens once. */
  repeatDays: number;
};

export type TaskInput = Omit<Task, 'id'>;

export const DAY_MINUTES = 24 * 60;
export const EVERY_DAY = 0b1111111;
export const WEEKDAYS = 0b0011111;
export const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const pad = (value: number) => String(value).padStart(2, '0');

export const toDateKey = (date: Date): DateKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const toTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function toDate(key: DateKey, time = '00:00'): Date {
  const [year, month, day] = key.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

export function addDays(key: DateKey, days: number): DateKey {
  const date = toDate(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** 0 for Monday to 6 for Sunday. */
export const weekdayIndex = (key: DateKey) => (toDate(key).getDay() + 6) % 7;

/** The bit for a date's weekday, Monday first. */
export const dayBit = (key: DateKey) => 1 << weekdayIndex(key);

/** The Monday of a date's week. */
export const weekStart = (key: DateKey) => addDays(key, -weekdayIndex(key));

export function occursOn(task: TaskInput, key: DateKey): boolean {
  if (task.repeatDays === 0) return key === task.startDate;
  return key >= task.startDate && (task.repeatDays & dayBit(key)) !== 0;
}

/** The first day the task happens on or after `from`, or null if it is over. */
export function nextOccurrence(task: TaskInput, from: DateKey): DateKey | null {
  if (task.repeatDays === 0) return task.startDate >= from ? task.startDate : null;
  let key = from > task.startDate ? from : task.startDate;
  for (let i = 0; i < 7; i++, key = addDays(key, 1)) {
    if (occursOn(task, key)) return key;
  }
  return null;
}

/** When the reminder for one occurrence goes off, or null if it has none. */
export function reminderTime(
  task: Pick<TaskInput, 'time' | 'remindMinutes'>,
  key: DateKey,
): Date | null {
  if (task.remindMinutes === null) return null;
  // Whole days move by calendar day, so "1 day before" keeps the same clock
  // time even when the clocks change.
  const date = toDate(addDays(key, -Math.floor(task.remindMinutes / DAY_MINUTES)), task.time);
  date.setMinutes(date.getMinutes() - (task.remindMinutes % DAY_MINUTES));
  return date;
}

export const formatTime = (time: string) =>
  toDate('2000-01-01', time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

/** The first of the month, a number of months away. */
export function monthStart(key: DateKey, offset = 0): DateKey {
  const date = toDate(key);
  return toDateKey(new Date(date.getFullYear(), date.getMonth() + offset, 1));
}

/** Every day of a date's month. */
export function daysInMonth(key: DateKey): DateKey[] {
  const first = monthStart(key);
  const count = toDate(addDays(monthStart(key, 1), -1)).getDate();
  return Array.from({ length: count }, (_, index) => addDays(first, index));
}

export const formatFullDay = (key: DateKey) =>
  toDate(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Whether the phone shows times with AM and PM. */
export const usesTwelveHours = () => !hourText(13).includes('13');

const hourText = (hour: number) =>
  toDate('2000-01-01', `${hour}:00`).toLocaleTimeString(undefined, { hour: 'numeric' }).trim();

/** A label for a whole hour, such as '08:00' or '8 AM', matching the phone's clock. */
export function formatHour(hour: number): string {
  const text = hourText(hour);
  return /^\d+$/.test(text) ? `${text.padStart(2, '0')}:00` : text;
}

export const formatDay = (key: DateKey) =>
  toDate(key).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export function relativeDay(key: DateKey, today: DateKey): string {
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  if (key === addDays(today, -1)) return 'Yesterday';
  return formatDay(key);
}

export function describeRepeat(repeatDays: number): string {
  if (repeatDays === 0) return 'Once';
  if (repeatDays === EVERY_DAY) return 'Every day';
  if (repeatDays === WEEKDAYS) return 'Weekdays';
  const days = dayNames.filter((_, i) => repeatDays & (1 << i));
  return days.length === 1 ? `Every ${days[0]}` : days.map((day) => day.slice(0, 3)).join(', ');
}
