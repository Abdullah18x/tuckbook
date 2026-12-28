import type { SQLiteDatabase, SQLiteBindValue } from 'expo-sqlite';

import { migrations, runStep } from '@/db/migrations';

/** The app's first name. It marks every backup, so changing it would make older ones unreadable. */
const APP = 'student-planner';

type Row = Record<string, string | number | null>;

export type Backup = {
  app: typeof APP;
  /** The database version the rows were saved from. */
  version: number;
  /** ISO date and time. */
  createdAt: string;
  tables: Record<string, Row[]>;
};

/** A problem with the chosen file, in words that can be shown to the student. */
export class BackupError extends Error {}

const DAMAGED = 'This file is damaged, so it can’t be restored.';

/** The app's own tables. A table always comes after the ones it refers to. */
async function tableNames(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY rowid",
  );
  return rows.map(({ name }) => name);
}

export async function createBackup(db: SQLiteDatabase, now: Date): Promise<Backup> {
  const tables: Backup['tables'] = {};
  for (const name of await tableNames(db)) {
    tables[name] = await db.getAllAsync<Row>(`SELECT * FROM "${name}"`);
  }
  return { app: APP, version: migrations.length, createdAt: now.toISOString(), tables };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Checks that a file is one of this app's backups. */
export function readBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!isObject(data) || data.app !== APP) {
    throw new BackupError('This isn’t a Tuckbook backup file.');
  }
  const { version, createdAt, tables } = data;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) throw new BackupError(DAMAGED);
  if (version > migrations.length) {
    throw new BackupError('This backup is from a newer version of the app. Update the app, then try again.');
  }
  if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) throw new BackupError(DAMAGED);
  if (!isObject(tables) || !Object.values(tables).every((rows) => Array.isArray(rows) && rows.every(isObject))) {
    throw new BackupError(DAMAGED);
  }
  return data as Backup;
}

/**
 * Replaces everything with the backup. It all happens in one transaction, so if any
 * part fails, or `check` finds the result cannot be opened, the current data stays.
 * Nothing else may use the database until this finishes.
 */
export async function restoreBackup(db: SQLiteDatabase, backup: Backup, check: () => Promise<unknown>) {
  try {
    await db.withTransactionAsync(async () => {
      for (const name of (await tableNames(db)).reverse()) await db.execAsync(`DROP TABLE "${name}"`);
      // Rebuild the tables as they were when the backup was made, then upgrade them.
      for (let step = 0; step < backup.version; step++) await runStep(db, step);
      const names = await tableNames(db);
      if (Object.keys(backup.tables).sort().join() !== [...names].sort().join()) throw new Error('Different tables');
      for (const name of names) await insertRows(db, name, backup.tables[name]);
      for (let step = backup.version; step < migrations.length; step++) await runStep(db, step);
      await check();
    });
  } catch {
    throw new BackupError('This backup couldn’t be restored. Nothing on this phone has changed.');
  }
}

/** `table` comes from the database itself, and columns are checked, so neither is trusted from the file. */
async function insertRows(db: SQLiteDatabase, table: string, rows: Row[]) {
  const info = await db.getAllAsync<{ name: string; type: string }>(`PRAGMA table_info("${table}")`);
  const sql = `INSERT INTO "${table}" (${info.map(({ name }) => `"${name}"`).join(', ')})
               VALUES (${info.map(() => '?').join(', ')})`;
  for (const row of rows) {
    if (Object.keys(row).length !== info.length) throw new Error('Different columns');
    const values = info.map(({ name, type }): SQLiteBindValue => {
      const value = row[name];
      // SQLite would accept text in a number column, and the app would then fail to add it up.
      if (value !== null && typeof value !== (type === 'TEXT' ? 'string' : 'number')) throw new Error('Wrong type');
      return value;
    });
    await db.runAsync(sql, ...values);
  }
}

/** What a backup holds, for the student to check before restoring it. */
export function describeBackup({ tables }: Backup): string {
  const count = (names: string, one: string, many: string, include: (row: Row) => boolean = () => true) => {
    const total = names.split(' ').reduce((sum, name) => sum + (tables[name]?.filter(include).length ?? 0), 0);
    return total === 0 ? null : `${total} ${total === 1 ? one : many}`;
  };
  const parts = [
    count('tasks', 'task', 'tasks'),
    count('classes', 'routine', 'routines'),
    count('accounts', 'account', 'accounts'),
    // Older backups call this table 'spending'.
    count('transactions spending', 'money entry', 'money entries'),
    count('debts', 'debt', 'debts'),
    count('notes', 'note', 'notes', (note) => !note.deleted_at),
    count('notes', 'note in the trash', 'notes in the trash', (note) => Boolean(note.deleted_at)),
    count('meals', 'meal', 'meals'),
    count('recipes', 'recipe', 'recipes'),
    count('stock', 'item in stock', 'items in stock', (item) => item.level !== 'out'),
    count('groceries', 'grocery item', 'grocery items'),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Nothing saved yet';
}
