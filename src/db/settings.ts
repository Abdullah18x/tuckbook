import type { SQLiteDatabase } from 'expo-sqlite';

export const themePreferences = ['light', 'dark', 'system'] as const;
export type ThemePreference = (typeof themePreferences)[number];

const THEME_KEY = 'theme';

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export async function getThemePreference(db: SQLiteDatabase): Promise<ThemePreference> {
  const saved = await getSetting(db, THEME_KEY);
  return themePreferences.find((option) => option === saved) ?? 'system';
}

export const setThemePreference = (db: SQLiteDatabase, value: ThemePreference) =>
  setSetting(db, THEME_KEY, value);
