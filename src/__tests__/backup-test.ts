import type { SQLiteDatabase } from 'expo-sqlite';

import { type Backup, BackupError, createBackup, describeBackup, readBackup, restoreBackup } from '@/backup/backup';
import { insertClass, loadClasses } from '@/db/classes';
import { buyGrocery, loadGroceries, loadMeals, loadRecipes, loadStock, saveGrocery, saveMeal, saveRecipe } from '@/db/food';
import { migrate, migrations } from '@/db/migrations';
import { insertAccount, loadMoney, saveDebt, saveTransaction, setRange } from '@/db/money';
import { loadNotes, loadTrash, saveNote, trashNote } from '@/db/notes';
import { getThemePreference, setThemePreference } from '@/db/settings';
import { insertTask, loadTasks, setTaskDone } from '@/db/tasks';

import { createTestDb } from './test-db';

const DAY = '2027-01-11';
const NOW = new Date(2027, 0, 11, 12);
const task = { title: 'Read', startDate: DAY, time: '19:00', remindMinutes: null, repeatDays: 0 };

let db: SQLiteDatabase;
const ok = async () => {};
const everything = async (from: SQLiteDatabase) => ({
  ...(await loadTasks(from, DAY)),
  classes: await loadClasses(from),
  money: await loadMoney(from),
  notes: await loadNotes(from),
  trash: await loadTrash(from),
  meals: await loadMeals(from),
  groceries: await loadGroceries(from),
  stock: await loadStock(from),
  recipes: await loadRecipes(from),
  theme: await getThemePreference(from),
});
/** Goes through text, as a real file does. */
const makeFile = async (from: SQLiteDatabase) => JSON.stringify(await createBackup(from, NOW));

async function fill(target: SQLiteDatabase) {
  await insertTask(target, task);
  await setTaskDone(target, 1, DAY, true, DAY);
  await insertClass(target, {
    title: 'It’s "maths"',
    repeatWeeks: 1,
    startDate: DAY,
    sessions: [{ day: 0, time: '10:00', endTime: '11:00', room: '204' }],
    remindMinutes: 10,
    color: 'sky',
  });
  await insertAccount(target, { name: 'Current', currency: 'GBP', opening: 10000, color: 'orange' }, DAY);
  await saveTransaction(target, { accountId: 1, direction: 'in', amount: 680, date: DAY, title: 'Shift', category: 'pay' });
  await setRange(target, { kind: 'last', count: 3, unit: 'weeks' });
  await saveDebt(target, {
    direction: 'owe',
    person: 'Maya',
    amount: 1200,
    currency: 'GBP',
    reason: '',
    remindOn: null,
    settledOn: null,
    startAccount: 1,
    settleAccount: null,
  }, DAY);
  await saveNote(target, { title: '', html: '<html>\n<p>Line <b>one</b></p>\n</html>', group: 'home', pinned: true }, NOW);
  await trashNote(target, await saveNote(target, { title: 'Old', html: '', group: 'study', pinned: false }, NOW), NOW);
  await saveRecipe(target, { title: 'Wrap', kcal: null, method: 'Roll it.', items: [{ title: 'Rice', amount: '1 cup' }] });
  await saveMeal(target, { type: 'lunch', title: 'Wrap', kcal: null, date: DAY, eaten: false, recipeId: 1 });
  await saveGrocery(target, { title: 'Rice', amount: '1', unit: 'kg' });
  await buyGrocery(target, 1, DAY);
  await saveGrocery(target, { title: 'Eggs', amount: '', unit: '' });
  await setThemePreference(target, 'dark');
}

beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
  await fill(db);
});

it('brings everything back on another phone, replacing what was there', async () => {
  const other = createTestDb();
  await migrate(other);
  await insertTask(other, { ...task, title: 'Old' });
  await insertTask(other, { ...task, title: 'Older' });
  await insertAccount(other, { name: 'Old', currency: 'USD', opening: 1, color: 'red' }, DAY);
  await saveTransaction(other, { accountId: 1, direction: 'out', amount: 1, date: DAY, title: '', category: 'other' });

  await restoreBackup(other, readBackup(await makeFile(db)), ok);
  expect(await everything(other)).toEqual(await everything(db));
  // New entries still work, and deleting still takes related rows along.
  await insertTask(other, task);
  expect((await loadTasks(other, DAY)).tasks.map(({ id }) => id)).toEqual([1, 2]);
  await other.runAsync('DELETE FROM accounts');
  expect((await loadMoney(other)).transactions).toEqual([]);
});

it('upgrades a backup from every earlier version', async () => {
  for (let version = 1; version < migrations.length; version++) {
    const old = createTestDb();
    await migrate(old, migrations.slice(0, version));
    await setThemePreference(old, 'light');
    if (version >= 2) await insertTask(old, task);
    if (version === 3) {
      await old.runAsync(
        `INSERT INTO classes (title, room, days, start_date, repeat_weeks, time, end_time, color)
         VALUES ('Exam', 'Hall', 0, '${DAY}', 0, '09:00', '10:00', 'pink')`,
      );
    }
    if (version === 6) {
      await old.execAsync(`INSERT INTO accounts (name, currency, opening) VALUES ('Current', 'GBP', 1000);
        INSERT INTO spending (account_id, amount, date, category) VALUES (1, 300, '${DAY}', 'food')`);
    }
    const backup = readBackup(JSON.stringify({ ...(await createBackup(old, NOW)), version }));
    await restoreBackup(db, backup, ok);
    const result = await everything(db);
    expect(result.theme).toBe('light');
    expect(result.tasks).toHaveLength(version >= 2 ? 1 : 0);
    if (version === 6) {
      expect(describeBackup(backup)).toContain('1 account, 1 money entry');
      expect(result.money.accounts).toMatchObject([{ balance: 700, openedOn: DAY }]);
    } else {
      expect(result.money.accounts).toEqual([]);
    }
    if (version === 3) expect(result.classes[0].sessions).toMatchObject([{ day: DAY, room: 'Hall' }]);
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(migrations.length);
  }
});

describe('a file that cannot be used', () => {
  it.each([
    ['not JSON', 'hello'],
    ['another app', '{"app":"other"}'],
    ['a list', '[]'],
    ['no version', '{"app":"student-planner"}'],
    ['a newer version', JSON.stringify({ app: 'student-planner', version: 99, createdAt: NOW, tables: {} })],
    ['bad rows', JSON.stringify({ app: 'student-planner', version: 1, createdAt: NOW, tables: { settings: [1] } })],
  ])('refuses %s', (_, text) => {
    expect(() => readBackup(text)).toThrow(BackupError);
  });

  const breakIt: [string, (backup: Backup) => void][] = [
    ['a missing table', ({ tables }) => delete tables.debts],
    ['an extra table', ({ tables }) => (tables['x"; DROP TABLE tasks; --'] = [])],
    ['an extra column', ({ tables }) => (tables.tasks[0].extra = 1)],
    ['a missing column', ({ tables }) => delete tables.tasks[0].title],
    ['text as an amount', ({ tables }) => (tables.transactions[0].amount = '680')],
    ['a negative amount', ({ tables }) => (tables.transactions[0].amount = -1)],
    ['an entry without its account', ({ tables }) => (tables.accounts = [])],
    ['a debt without its entry', ({ tables }) => (tables.debts[0].start_entry = 99)],
    ['a purchase without its stock', ({ tables }) => (tables.stock = [])],
    ['a meal without its recipe', ({ tables }) => (tables.meal_recipes[0].recipe_id = 99)],
    ['an unknown direction', ({ tables }) => (tables.transactions[0].direction = 'sideways')],
    ['broken class times', ({ tables }) => (tables.classes[0].sessions = 'oops')],
    ['the wrong version', (backup) => (backup.version = 2)],
  ];
  it.each(breakIt)('keeps the current data after %s', async (_, spoil) => {
    const before = await everything(db);
    const backup = readBackup(await makeFile(db));
    spoil(backup);
    await expect(restoreBackup(db, backup, ok)).rejects.toThrow('Nothing on this phone has changed');
    expect(await everything(db)).toEqual(before);
  });

  it('keeps the current data when the result cannot be opened', async () => {
    const before = await everything(db);
    const empty = createTestDb();
    await migrate(empty);
    const check = () => Promise.reject(new Error('unreadable'));
    await expect(restoreBackup(db, await createBackup(empty, NOW), check)).rejects.toThrow(BackupError);
    expect(await everything(db)).toEqual(before);
  });
});

it('describes what is inside', async () => {
  expect(describeBackup(await createBackup(db, NOW))).toBe(
    '1 task, 1 routine, 1 account, 2 money entries, 1 debt, 1 note, 1 note in the trash, 1 meal, 1 recipe, 1 item in stock, 1 grocery item',
  );
});
