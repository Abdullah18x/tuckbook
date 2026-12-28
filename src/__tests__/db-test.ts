import { migrate, migrations } from '@/db/migrations';
import { getThemePreference, setThemePreference } from '@/db/settings';

import { createTestDb } from './test-db';

const version = async (db: ReturnType<typeof createTestDb>) =>
  (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version;

describe('migrate', () => {
  it('brings a new database to the latest version', async () => {
    const db = createTestDb();
    await migrate(db);
    expect(await version(db)).toBe(migrations.length);
  });

  it('keeps saved data when it runs again', async () => {
    const db = createTestDb();
    await migrate(db);
    await setThemePreference(db, 'dark');
    await migrate(db);
    expect(await getThemePreference(db)).toBe('dark');
  });

  it('runs only the new steps on an older database', async () => {
    const db = createTestDb();
    await migrate(db);
    await setThemePreference(db, 'dark');
    await migrate(db, [...migrations, 'CREATE TABLE extra (id INTEGER PRIMARY KEY);']);
    expect(await version(db)).toBe(migrations.length + 1);
    expect(await getThemePreference(db)).toBe('dark');
  });

  it('undoes a step that fails part way', async () => {
    const db = createTestDb();
    await migrate(db);
    const broken = 'CREATE TABLE half (id INTEGER); INSERT INTO missing VALUES (1);';
    await expect(migrate(db, [...migrations, broken])).rejects.toThrow();
    expect(await version(db)).toBe(migrations.length);
    expect(await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'half'")).toBeNull();
  });

  it('refuses data from a newer version of the app', async () => {
    const db = createTestDb();
    await db.execAsync('PRAGMA user_version = 99');
    await expect(migrate(db)).rejects.toThrow('newer version');
  });
});

describe('theme preference', () => {
  it('matches the phone until something is chosen', async () => {
    const db = createTestDb();
    await migrate(db);
    expect(await getThemePreference(db)).toBe('system');
  });

  it('replaces the previous choice', async () => {
    const db = createTestDb();
    await migrate(db);
    await setThemePreference(db, 'dark');
    await setThemePreference(db, 'light');
    expect(await getThemePreference(db)).toBe('light');
  });

  it('ignores a value it does not recognise', async () => {
    const db = createTestDb();
    await migrate(db);
    await db.runAsync("INSERT INTO settings (key, value) VALUES ('theme', 'neon')");
    expect(await getThemePreference(db)).toBe('system');
  });
});
