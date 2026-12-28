import { buildAgenda, type Completion, planTaskReminders } from '@/tasks/agenda';
import { soonest } from '@/planner/reminders';
import { editTaskState, newTaskState, readForm } from '@/tasks/formState';
import {
  describeRepeat,
  nextOccurrence,
  occursOn,
  reminderTime,
  type Task,
  toDate,
  usesTwelveHours,
  WEEKDAYS,
} from '@/tasks/schedule';

// 11 January 2027 is a Monday.
const MONDAY = '2027-01-11';
const MON_WED_FRI = 0b0010101;

const task = (over: Partial<Task> = {}): Task => ({
  id: 1,
  title: 'Read',
  startDate: MONDAY,
  time: '19:00',
  remindMinutes: 10,
  repeatDays: 0,
  ...over,
});
const planReminders = (tasks: Task[], done: Completion[], now: Date, limit: number) =>
  soonest(planTaskReminders(tasks, done, now), limit);
const tick = (date: string, doneOn = date, taskId = 1): Completion => ({ taskId, date, doneOn });

describe('repeats', () => {
  it('follows custom days from the start date', () => {
    const custom = task({ repeatDays: MON_WED_FRI });
    expect(occursOn(custom, '2027-01-13')).toBe(true);
    expect(occursOn(custom, '2027-01-12')).toBe(false);
    expect(occursOn(custom, '2027-01-08')).toBe(false);
  });

  it('finds the next custom day when the start date is not one of them', () => {
    expect(nextOccurrence(task({ startDate: '2027-01-12', repeatDays: MON_WED_FRI }), '2027-01-01')).toBe('2027-01-13');
  });

  it('crosses the end of a month and year', () => {
    expect(nextOccurrence(task({ startDate: '2026-12-31', repeatDays: 1 }), '2026-12-31')).toBe('2027-01-04');
  });

  it('describes days in plain words', () => {
    expect(describeRepeat(MON_WED_FRI)).toBe('Mon, Wed, Fri');
    expect(describeRepeat(WEEKDAYS)).toBe('Weekdays');
    expect(describeRepeat(0b1000000)).toBe('Every Sunday');
  });
});

describe('clock style', () => {
  it.each([
    ['1 PM', true],
    ['13', false],
    ['13 Uhr', false],
    ['13 h', false],
  ])('reads "%s" correctly', (text, expected) => {
    const spy = jest.spyOn(Date.prototype, 'toLocaleTimeString').mockReturnValue(text);
    expect(usesTwelveHours()).toBe(expected);
    spy.mockRestore();
  });
});

describe('reminder times', () => {
  it.each([
    [0, toDate(MONDAY, '19:00')],
    [10, toDate(MONDAY, '18:50')],
    [150, toDate(MONDAY, '16:30')],
    [2 * 24 * 60, toDate('2027-01-09', '19:00')],
    [20 * 60, toDate('2027-01-10', '23:00')],
  ])('goes off %i minutes before', (remindMinutes, expected) => {
    expect(reminderTime(task({ remindMinutes }), MONDAY)).toEqual(expected);
  });
});

describe('agenda', () => {
  it('sorts tasks into still to do, today and coming up', () => {
    const agenda = buildAgenda(
      [
        task({ id: 1, startDate: '2027-01-10' }),
        task({ id: 2, time: '14:00' }),
        task({ id: 3, time: '08:00', startDate: '2027-01-04', repeatDays: MON_WED_FRI }),
        task({ id: 4, startDate: '2027-01-20' }),
        task({ id: 5, startDate: '2027-01-04', repeatDays: 0b0000010 }),
      ],
      [tick(MONDAY, MONDAY, 3)],
      MONDAY,
    );
    expect(agenda.overdue.map((i) => i.task.id)).toEqual([1]);
    expect(agenda.due.map((i) => [i.task.id, i.done])).toEqual([[3, true], [2, false]]);
    expect(agenda.upcoming.map((i) => [i.task.id, i.date])).toEqual([[5, '2027-01-12'], [4, '2027-01-20']]);
  });

  it('keeps a late task visible on the day it is ticked, then drops it', () => {
    const late = task({ startDate: '2027-01-10' });
    const done = [tick('2027-01-10', MONDAY)];
    expect(buildAgenda([late], done, MONDAY).overdue).toHaveLength(1);
    expect(buildAgenda([late], done, '2027-01-12').overdue).toHaveLength(0);
  });

  it('starts a repeating task fresh each day', () => {
    const daily = task({ repeatDays: 127 });
    expect(buildAgenda([daily], [tick(MONDAY)], '2027-01-12').due[0].done).toBe(false);
  });
});

describe('planned reminders', () => {
  const now = toDate(MONDAY, '18:55');

  it('skips past times, finished tasks and tasks without reminders', () => {
    const plan = planReminders(
      [task(), task({ id: 2, time: '20:00' }), task({ id: 3, time: '20:00' }), task({ id: 4, time: '20:00', remindMinutes: null })],
      [tick(MONDAY, MONDAY, 2)],
      now,
      50,
    );
    expect(plan.map((r) => r.id)).toEqual([expect.stringMatching(/^task-3-2027-01-11-/)]);
  });

  it('books only the custom days', () => {
    const plan = planReminders([task({ repeatDays: MON_WED_FRI })], [], now, 4);
    expect(plan.map((r) => r.date)).toEqual(
      ['2027-01-13', '2027-01-15', '2027-01-18', '2027-01-20'].map((d) => toDate(d, '18:50')),
    );
  });

  it('includes a one-time task months away', () => {
    expect(planReminders([task({ startDate: '2027-06-01' })], [], now, 50)).toHaveLength(1);
  });

  it('says which day the task is on, seen from the reminder', () => {
    const [reminder] = planReminders([task({ startDate: '2027-01-14', remindMinutes: 24 * 60 })], [], now, 50);
    expect(reminder.date).toEqual(toDate('2027-01-13', '19:00'));
    expect(reminder.body).toMatch(/^Tomorrow at /);
  });

  it('keeps the soonest reminders when there are too many', () => {
    const plan = planReminders([task({ repeatDays: 127 }), task({ id: 2, time: '20:00' })], [], now, 1);
    expect(plan[0].id).toMatch(/^task-2-/);
  });
});

describe('task form', () => {
  const base = { ...newTaskState(toDate(MONDAY, '09:20')), title: ' Read ' };

  it('starts at the next full hour', () => {
    expect([base.date, base.time]).toEqual([MONDAY, '10:00']);
    expect(newTaskState(toDate(MONDAY, '23:30'))).toMatchObject({ date: '2027-01-12', time: '00:00' });
  });

  it.each([
    ['45', 'minutes', 45],
    ['3', 'hours', 180],
    ['30', 'days', 43200],
  ] as const)('reads a custom reminder of %s %s', (remindAmount, remindUnit, minutes) => {
    const { task: result } = readForm({ ...base, remind: 'custom', remindAmount, remindUnit });
    expect(result).toMatchObject({ title: 'Read', remindMinutes: minutes });
  });

  it.each(['', '0', '-5', '1.5', 'soon', '31'])('rejects a custom reminder of "%s" days', (remindAmount) => {
    const result = readForm({ ...base, remind: 'custom', remindAmount, remindUnit: 'days' });
    expect(result.task).toBeNull();
    expect(result.errors.remind).toBeDefined();
  });

  it('needs a name and at least one custom day', () => {
    const { errors } = readForm({ ...base, title: '  ', repeat: 'custom', customDays: 0 });
    expect(Object.keys(errors).sort()).toEqual(['repeat', 'title']);
  });

  it('keeps weekly on the chosen date’s weekday', () => {
    expect(readForm({ ...base, repeat: 'weekly', date: '2027-01-17' }).task?.repeatDays).toBe(0b1000000);
  });

  it.each([
    [{ remindMinutes: null, repeatDays: 0 }, { remind: 'off', repeat: 'never' }],
    [{ remindMinutes: 0, repeatDays: 127 }, { remind: '0', repeat: 'daily' }],
    [{ remindMinutes: 180, repeatDays: MON_WED_FRI }, { remind: 'custom', remindAmount: '3', remindUnit: 'hours', repeat: 'custom' }],
    [{ remindMinutes: 2880, repeatDays: 1 }, { remind: 'custom', remindAmount: '2', remindUnit: 'days', repeat: 'weekly' }],
    [{ remindMinutes: 90, repeatDays: 31 }, { remind: 'custom', remindAmount: '90', remindUnit: 'minutes', repeat: 'weekdays' }],
  ])('reopens a saved task with the same choices %#', (saved, expected) => {
    const original = task(saved);
    const state = editTaskState(original);
    expect(state).toMatchObject(expected);
    expect({ id: 1, ...readForm(state).task }).toEqual(original);
  });
});
