import type { SQLiteDatabase } from 'expo-sqlite';

import { migrate, migrations } from '@/db/migrations';
import { getThemePreference, setThemePreference } from '@/db/settings';
import { deleteTask, insertTask, loadTasks, setTaskDone, updateTask } from '@/db/tasks';

import { createTestDb } from './test-db';

const input = { title: 'Read', startDate: '2027-01-11', time: '19:00', remindMinutes: 180, repeatDays: 0 };
let db: SQLiteDatabase;

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

it('upgrades a step 1 database without losing the saved theme', async () => {
  const old = createTestDb();
  await migrate(old, migrations.slice(0, 1));
  await setThemePreference(old, 'dark');
  await migrate(old);
  expect(await getThemePreference(old)).toBe('dark');
  expect((await loadTasks(old, '2027-01-11')).tasks).toEqual([]);
});

it('saves, changes and deletes a task', async () => {
  await insertTask(db, input);
  const [saved] = (await loadTasks(db, '2027-01-11')).tasks;
  expect(saved).toEqual({ id: 1, ...input });
  await updateTask(db, 1, { ...input, remindMinutes: null, repeatDays: 21 });
  expect((await loadTasks(db, '2027-01-11')).tasks[0]).toMatchObject({ remindMinutes: null, repeatDays: 21 });
  await setTaskDone(db, 1, '2027-01-11', true, '2027-01-11');
  await deleteTask(db, 1);
  expect(await loadTasks(db, '2027-01-11')).toEqual({ tasks: [], completions: [] });
});

it('ticks and unticks one day', async () => {
  await insertTask(db, { ...input, repeatDays: 127 });
  await setTaskDone(db, 1, '2027-01-11', true, '2027-01-11');
  await setTaskDone(db, 1, '2027-01-11', true, '2027-01-11');
  expect((await loadTasks(db, '2027-01-11')).completions).toEqual([
    { taskId: 1, date: '2027-01-11', doneOn: '2027-01-11' },
  ]);
  await setTaskDone(db, 1, '2027-01-11', false, '2027-01-11');
  expect((await loadTasks(db, '2027-01-11')).completions).toEqual([]);
});

it('keeps unfinished late tasks and hides ones finished earlier', async () => {
  await insertTask(db, { ...input, title: 'Late' });
  await insertTask(db, { ...input, title: 'Finished' });
  await setTaskDone(db, 2, '2027-01-11', true, '2027-01-12');
  expect((await loadTasks(db, '2027-01-12')).tasks).toHaveLength(2);
  expect((await loadTasks(db, '2027-01-13')).tasks.map((t) => t.title)).toEqual(['Late']);
});
