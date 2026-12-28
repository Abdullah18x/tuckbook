import { readRemind, REMIND_ERROR, type RemindState, toRemindState } from '@/planner/remindState';
import {
  dayBit,
  type DateKey,
  EVERY_DAY,
  type Task,
  type TaskInput,
  toDateKey,
  toTime,
  WEEKDAYS,
} from '@/tasks/schedule';

export type RepeatChoice = 'never' | 'daily' | 'weekdays' | 'weekly' | 'custom';

export type TaskFormState = RemindState & {
  title: string;
  date: DateKey;
  time: string;
  repeat: RepeatChoice;
  /** Days picked under Custom, one bit each, Monday first. */
  customDays: number;
};

export type FormErrors = Partial<Record<'title' | 'remind' | 'repeat', string>>;

export const TASK_REMINDERS = [0, 10, 60];

export function newTaskState(now: Date): TaskFormState {
  // Start from the next full hour.
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
  const date = toDateKey(next);
  return {
    title: '',
    date,
    time: toTime(next),
    ...toRemindState(10, TASK_REMINDERS),
    repeat: 'never',
    customDays: dayBit(date),
  };
}

function toRepeatChoice({ repeatDays, startDate }: Task): RepeatChoice {
  if (repeatDays === 0) return 'never';
  if (repeatDays === EVERY_DAY) return 'daily';
  if (repeatDays === WEEKDAYS) return 'weekdays';
  return repeatDays === dayBit(startDate) ? 'weekly' : 'custom';
}

export const editTaskState = (task: Task): TaskFormState => ({
  title: task.title,
  date: task.startDate,
  time: task.time,
  ...toRemindState(task.remindMinutes, TASK_REMINDERS),
  repeat: toRepeatChoice(task),
  customDays: task.repeatDays || dayBit(task.startDate),
});

function repeatDays(state: TaskFormState): number {
  switch (state.repeat) {
    case 'never':
      return 0;
    case 'daily':
      return EVERY_DAY;
    case 'weekdays':
      return WEEKDAYS;
    case 'weekly':
      return dayBit(state.date);
    case 'custom':
      return state.customDays;
  }
}

export function readForm(state: TaskFormState): { task: TaskInput | null; errors: FormErrors } {
  const errors: FormErrors = {};
  const title = state.title.trim();
  const lead = readRemind(state);
  const days = repeatDays(state);
  if (!title) errors.title = 'Add a name for this task.';
  if (lead === undefined) errors.remind = REMIND_ERROR;
  if (state.repeat === 'custom' && days === 0) errors.repeat = 'Pick at least one day.';
  if (lead === undefined || Object.keys(errors).length > 0) return { task: null, errors };
  return {
    task: { title, startDate: state.date, time: state.time, remindMinutes: lead, repeatDays: days },
    errors,
  };
}
