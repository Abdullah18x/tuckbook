import type { SQLiteDatabase } from 'expo-sqlite';

import {
  editClassState,
  newClassState,
  readClassForm,
  toggleSession,
  withStart,
  withWeeks,
} from '@/classes/formState';
import { hourRange, placeSideBySide } from '@/classes/layout';
import {
  classesOn,
  type ClassItem,
  type ClassSession,
  nextSession,
  planClassReminders,
  weeksBetween,
} from '@/classes/schedule';
import { deleteClass, insertClass, loadClasses, updateClass } from '@/db/classes';
import { migrate, migrations } from '@/db/migrations';
import { pickHeadline } from '@/tasks/agenda';
import { addDays, toDate, weekStart } from '@/tasks/schedule';

import { createTestDb, rollBackTo } from './test-db';

// 11 January 2027 is a Monday.
const MONDAY = '2027-01-11';
const monday: ClassSession = { day: 0, time: '10:00', endTime: '11:30', room: '204' };
const thursday: ClassSession = { day: 3, time: '14:00', endTime: '15:00', room: '101' };
const december: ClassSession = { day: '2026-12-02', time: '12:00', endTime: '13:00', room: '204' };
const january: ClassSession = { day: '2027-01-02', time: '10:00', endTime: '11:00', room: '205' };

const item = (over: Partial<ClassItem> = {}): ClassItem => ({
  id: 1,
  title: 'Statistics',
  repeatWeeks: 1,
  startDate: MONDAY,
  sessions: [monday, thursday],
  remindMinutes: 10,
  color: 'sky',
  ...over,
});
const onDates = { repeatWeeks: 0, startDate: '2026-12-02', sessions: [december, january] };
const heldOn = (entry: ClassItem, day: string) => classesOn([entry], day).length > 0;

describe('class days', () => {
  it('finds the Monday of any day, across a new year', () => {
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    expect(weekStart(MONDAY)).toBe(MONDAY);
  });

  it('counts weeks over a clock change', () => {
    expect(weeksBetween('2027-03-08', '2027-03-15')).toBe(1);
    expect(weeksBetween('2027-03-22', '2027-04-04')).toBe(1);
    expect(weeksBetween('2027-10-25', '2027-11-08')).toBe(2);
    expect(weeksBetween(MONDAY, '2027-01-04')).toBe(-1);
  });

  it('gives each weekday its own time and room', () => {
    expect(classesOn([item()], MONDAY)).toEqual([
      { id: 1, title: 'Statistics', color: 'sky', time: '10:00', endTime: '11:30', room: '204' },
    ]);
    expect(classesOn([item()], '2027-01-14')).toMatchObject([{ time: '14:00', room: '101' }]);
    expect(heldOn(item(), '2027-01-15')).toBe(false);
    expect(heldOn(item(), '2027-01-07')).toBe(false);
  });

  it('gives each date its own time and room', () => {
    expect(classesOn([item(onDates)], '2026-12-02')).toMatchObject([{ time: '12:00', room: '204' }]);
    expect(classesOn([item(onDates)], '2027-01-02')).toMatchObject([{ time: '10:00', room: '205' }]);
    expect(heldOn(item(onDates), '2026-12-09')).toBe(false);
    expect(nextSession(item(onDates), december, '2026-12-03')).toBeNull();
  });

  it.each([1, 2, 3, 5])('repeats every %i weeks', (repeatWeeks) => {
    const entry = item({ repeatWeeks });
    const weeks = Array.from({ length: 11 }, (_, week) => week);
    expect(weeks.filter((week) => heldOn(entry, addDays(MONDAY, week * 7)))).toEqual(
      weeks.filter((week) => week % repeatWeeks === 0),
    );
    expect(nextSession(entry, monday, '2027-01-12')).toBe(addDays(MONDAY, repeatWeeks * 7));
  });

  it('lists a day in time order', () => {
    const early = item({ id: 2, sessions: [{ ...monday, time: '08:00' }] });
    expect(classesOn([item(), early], MONDAY).map((entry) => entry.id)).toEqual([2, 1]);
  });
});

describe('class reminders', () => {
  const now = toDate(MONDAY, '09:55');

  it('uses the time and room of each day, skipping one that has passed', () => {
    const plan = planClassReminders([item()], now);
    const on = (day: string) => plan.find((reminder) => reminder.day === day);
    expect(on(MONDAY)).toBeUndefined();
    expect(on('2027-01-14')).toMatchObject({ date: toDate('2027-01-14', '13:50'), title: 'Statistics' });
    expect(on('2027-01-14')?.body).toMatch(/^Today at .*, 101$/);
    expect(on('2027-01-18')?.body).toMatch(/, 204$/);
    expect(new Set(plan.map((reminder) => reminder.id)).size).toBe(plan.length);
  });

  it('leaves the room out when there is none', () => {
    const plan = planClassReminders([item({ sessions: [{ ...monday, room: '' }] })], now);
    expect(plan[0].body).not.toContain(',');
  });

  it('plans none when reminders are off', () => {
    expect(planClassReminders([item({ remindMinutes: null })], now)).toEqual([]);
  });

  it('books every date in a list, however far away', () => {
    const plan = planClassReminders([item(onDates)], toDate('2026-09-01', '09:00'));
    expect(plan.map((reminder) => reminder.date)).toEqual([
      toDate('2026-12-02', '11:50'),
      toDate('2027-01-02', '09:50'),
    ]);
  });

  it('stops about a month ahead for a repeating class', () => {
    const plan = planClassReminders([item({ sessions: [monday] })], now);
    expect(plan.length).toBeGreaterThanOrEqual(4);
    expect(plan.length).toBeLessThanOrEqual(5);
  });
});

describe('class form', () => {
  const base = { ...newClassState(MONDAY), title: ' Statistics ' };

  it('starts a weekly class from this Monday, even part way through the week', () => {
    expect(readClassForm(base, '2027-01-14').item).toMatchObject({
      title: 'Statistics',
      startDate: MONDAY,
      repeatWeeks: 1,
    });
  });

  it.each([
    [0, MONDAY],
    [1, '2027-01-18'],
    [2, '2027-01-25'],
  ])('starts a three-week class %i weeks away', (weeksAway, startDate) => {
    const state = { ...base, repeat: 'interval' as const, weeks: 3, weeksAway };
    expect(readClassForm(state, '2027-01-14').item).toMatchObject({ repeatWeeks: 3, startDate });
  });

  it('keeps the next week inside a shorter interval', () => {
    expect(withWeeks({ ...base, weeks: 4, weeksAway: 3 }, 2)).toMatchObject({ weeks: 2, weeksAway: 1 });
    expect(withWeeks({ ...base, weeks: 2, weeksAway: 1 }, 1)).toMatchObject({ weeks: 1, weeksAway: 0 });
  });

  it.each([
    [{ repeatWeeks: 1 }],
    [{ repeatWeeks: 2 }],
    [{ repeatWeeks: 3 }],
    [onDates],
    [{ remindMinutes: 45 }],
  ])('reopens and saves without changing anything %#', (over) => {
    const saved = item(over);
    // Weeks later, in weeks when it is on and weeks when it is off.
    for (const today of ['2027-02-10', '2027-02-17', '2027-02-24']) {
      const { item: result } = readClassForm(editClassState(saved, today), today, saved);
      expect({ id: 1, ...result }).toEqual(saved);
    }
  });

  it('reopens a class that starts in a later week', () => {
    const saved = item({ repeatWeeks: 3, startDate: '2027-01-25' });
    expect(editClassState(saved, MONDAY).weeksAway).toBe(2);
    expect(readClassForm(editClassState(saved, MONDAY), MONDAY, saved).item?.startDate).toBe('2027-01-25');
  });

  it('moves a class to a different week', () => {
    const saved = item({ repeatWeeks: 2 });
    const state = editClassState(saved, '2027-01-26');
    expect(state.weeksAway).toBe(0);
    const { item: result } = readClassForm({ ...state, weeksAway: 1 }, '2027-01-26', saved);
    expect(result?.startDate).toBe('2027-02-01');
  });

  it('adds days in order, copying the last time and room, and removes them', () => {
    const two = toggleSession([thursday], 0);
    expect(two).toEqual([{ ...thursday, day: 0 }, thursday]);
    expect(toggleSession(two, 3)).toEqual([{ ...thursday, day: 0 }]);
    expect(toggleSession([january], '2026-12-02').map((session) => session.day)).toEqual([
      '2026-12-02',
      '2027-01-02',
    ]);
    expect(toggleSession([], '2026-12-02')).toHaveLength(1);
  });

  it('explains what is missing', () => {
    const { item: result, errors } = readClassForm(
      { ...base, title: '', weekly: [], remind: 'custom', remindAmount: '0' },
      MONDAY,
    );
    expect(result).toBeNull();
    expect(Object.keys(errors).sort()).toEqual(['remind', 'sessions', 'title']);
    expect(readClassForm({ ...base, repeat: 'custom' }, MONDAY).errors).toEqual({
      sessions: 'Pick at least one date.',
    });
  });

  it('refuses one day that ends before it starts', () => {
    const weekly = [monday, { ...thursday, endTime: '14:00' }];
    expect(readClassForm({ ...base, weekly }, MONDAY).item).toBeNull();
  });

  it('keeps the length when the start moves', () => {
    expect(withStart(monday, '14:15')).toEqual({ ...monday, time: '14:15', endTime: '15:45' });
    expect(withStart(monday, '23:00')).toEqual({ ...monday, time: '23:00', endTime: '23:59' });
  });
});

describe('day layout', () => {
  it('puts overlapping items side by side and leaves the rest full width', () => {
    const placed = placeSideBySide([
      { id: 'a', start: 600, end: 700 },
      { id: 'b', start: 630, end: 660 },
      { id: 'c', start: 660, end: 720 },
      { id: 'd', start: 720, end: 780 },
    ]);
    expect(placed.map((p) => [p.id, p.column, p.columns])).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 1, 2],
      ['d', 0, 1],
    ]);
  });

  it('stretches the hours to fit early and late items', () => {
    expect(hourRange([])).toEqual({ first: 8, last: 18 });
    expect(hourRange([{ start: 390, end: 420 }, { start: 1410, end: 1440 }])).toEqual({ first: 6, last: 24 });
  });
});

describe('Today headline', () => {
  const due = [
    {
      date: MONDAY,
      done: false,
      task: { id: 1, title: 'Read', startDate: MONDAY, time: '09:00', remindMinutes: null, repeatDays: 0 },
    },
  ];

  it.each([
    ['08:00', { kind: 'next', title: 'Read' }],
    ['09:30', { kind: 'next', title: 'Statistics' }],
    ['10:30', { kind: 'now', title: 'Statistics', room: '204' }],
    ['11:30', { kind: 'missed', title: 'Read' }],
  ])('at %s', (time, expected) => {
    expect(pickHeadline(due, classesOn([item()], MONDAY), time)).toMatchObject(expected);
  });

  it('says when everything is finished, or nothing was planned', () => {
    expect(pickHeadline([], classesOn([item()], MONDAY), '12:00').kind).toBe('finished');
    expect(pickHeadline([], [], '12:00').kind).toBe('empty');
  });
});

describe('class storage', () => {
  let db: SQLiteDatabase;
  beforeEach(async () => {
    db = createTestDb();
    await migrate(db);
  });

  it('saves, changes and deletes a class', async () => {
    await insertClass(db, item());
    expect(await loadClasses(db)).toEqual([item()]);
    const changed = item({ ...onDates, remindMinutes: null, color: 'pink' });
    await updateClass(db, 1, changed);
    expect(await loadClasses(db)).toEqual([changed]);
    await deleteClass(db, 1);
    expect(await loadClasses(db)).toEqual([]);
  });

  it('keeps classes saved by earlier versions', async () => {
    const old = createTestDb();
    await migrate(old, migrations.slice(0, 3));
    await old.runAsync(
      `INSERT INTO classes (id, title, room, days, start_date, repeat_weeks, time, end_time, remind_minutes, color)
       VALUES (3, 'Exam', 'Hall', 0, '2027-01-11', 0, '09:00', '10:00', 5, 'pink'),
              (7, 'Maths', '', 9, '2027-01-11', 2, '09:00', '10:00', NULL, 'sky')`,
    );
    await migrate(old, migrations.slice(0, 4));
    await old.runAsync("UPDATE classes SET dates = '2027-01-11,2027-02-02' WHERE id = 3");
    await migrate(old);
    const times = { time: '09:00', endTime: '10:00' };
    expect(await loadClasses(old)).toEqual([
      {
        id: 3,
        title: 'Exam',
        repeatWeeks: 0,
        startDate: MONDAY,
        sessions: [
          { day: MONDAY, ...times, room: 'Hall' },
          { day: '2027-02-02', ...times, room: 'Hall' },
        ],
        remindMinutes: 5,
        color: 'pink',
      },
      {
        id: 7,
        title: 'Maths',
        repeatWeeks: 2,
        startDate: MONDAY,
        sessions: [
          { day: 0, ...times, room: '' },
          { day: 3, ...times, room: '' },
        ],
        remindMinutes: null,
        color: 'sky',
      },
    ]);
  });

  it('can be rolled back, then upgraded again, without losing a session', async () => {
    await insertClass(db, item());
    await insertClass(db, item(onDates));
    await rollBackTo(db, 4);
    await migrate(db);
    const sessions = (await loadClasses(db)).flatMap((entry) => entry.sessions);
    expect(sessions).toEqual([monday, thursday, december, january]);
  });
});
