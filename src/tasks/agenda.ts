import type { ClassEntry } from '@/classes/schedule';
import { type Reminder, upcomingReminders } from '@/planner/reminders';
import {
  type DateKey,
  nextOccurrence,
  occursOn,
  type Task,
} from '@/tasks/schedule';

export type Completion = { taskId: number; date: DateKey; doneOn: DateKey };
export type AgendaItem = { task: Task; date: DateKey; done: boolean };

const byTime = (a: AgendaItem, b: AgendaItem) =>
  a.date.localeCompare(b.date) || a.task.time.localeCompare(b.task.time) || a.task.id - b.task.id;

const key = (taskId: number, date: DateKey) => `${taskId}/${date}`;

export function buildAgenda(tasks: Task[], completions: Completion[], today: DateKey) {
  const doneOn = new Map(completions.map((c) => [key(c.taskId, c.date), c.doneOn]));
  const overdue: AgendaItem[] = [];
  const due: AgendaItem[] = [];
  const upcoming: AgendaItem[] = [];

  for (const task of tasks) {
    const item = (date: DateKey) => ({ task, date, done: doneOn.has(key(task.id, date)) });
    if (occursOn(task, today)) {
      due.push(item(today));
    } else if (task.repeatDays === 0 && task.startDate < today) {
      // Stays visible for the rest of the day it was ticked, so a slip can be undone.
      const ticked = doneOn.get(key(task.id, task.startDate));
      if (!ticked || ticked === today) overdue.push(item(task.startDate));
    } else {
      const next = nextOccurrence(task, today);
      if (next) upcoming.push(item(next));
    }
  }
  return { overdue: overdue.sort(byTime), due: due.sort(byTime), upcoming: upcoming.sort(byTime) };
}

/** The reminders for upcoming tasks that are not done yet. */
export function planTaskReminders(tasks: Task[], completions: Completion[], now: Date): Reminder[] {
  const done = new Set(completions.map((c) => key(c.taskId, c.date)));
  return tasks.flatMap((task) =>
    upcomingReminders(
      { id: `task-${task.id}`, title: task.title, time: task.time, remindMinutes: task.remindMinutes },
      (from) => nextOccurrence(task, from),
      now,
    ).filter((reminder) => !done.has(key(task.id, reminder.day))),
  );
}

/** The one thing to show at the top of Today. Times are 'HH:MM'. */
export type Headline =
  | { kind: 'empty' | 'finished' }
  | { kind: 'now' | 'next'; title: string; time: string; endTime?: string; room?: string }
  | { kind: 'missed'; title: string; time: string };

export function pickHeadline(due: AgendaItem[], classes: ClassEntry[], time: string): Headline {
  if (due.length === 0 && classes.length === 0) return { kind: 'empty' };
  const left = due.filter((item) => !item.done).map((item) => item.task);
  const current = classes.find((item) => item.time <= time && time < item.endTime);
  if (current) return { ...pickClass(current), kind: 'now' };
  const next = [...classes.map(pickClass), ...left]
    .filter((item) => item.time >= time)
    .sort((a, b) => a.time.localeCompare(b.time))[0];
  if (next) return { ...next, kind: 'next' };
  return left.length > 0 ? { kind: 'missed', title: left[0].title, time: left[0].time } : { kind: 'finished' };
}

const pickClass = ({ title, time, endTime, room }: ClassEntry) => ({ title, time, endTime, room });
