import type { SQLiteDatabase } from 'expo-sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/** Runs the app's real SQL against an in-memory SQLite database. */
export function createTestDb() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    getFirstAsync: async (sql: string, ...args: SQLInputValue[]) => raw.prepare(sql).get(...args) ?? null,
    getAllAsync: async (sql: string, ...args: SQLInputValue[]) => raw.prepare(sql).all(...args),
    runAsync: async (sql: string, ...args: SQLInputValue[]) => {
      const { changes, lastInsertRowid } = raw.prepare(sql).run(...args);
      return { changes, lastInsertRowId: Number(lastInsertRowid) };
    },
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return db as unknown as SQLiteDatabase;
}

/** Runs the rollback scripts, latest first, until the database is at `version`. */
export async function rollBackTo(db: SQLiteDatabase, version: number) {
  const scripts = readdirSync('docs/rollbacks').sort().reverse();
  for (const name of scripts.filter((script) => parseInt(script, 10) > version)) {
    await db.withTransactionAsync(() => db.execAsync(readFileSync(`docs/rollbacks/${name}`, 'utf8')));
  }
}
