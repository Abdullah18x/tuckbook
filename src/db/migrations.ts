import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'planner.db';

/**
 * Each entry upgrades the database by one version. Only ever add to the end:
 * phones that already ran an entry will not run it again.
 */
export const migrations: readonly string[] = [
  `CREATE TABLE settings (
     key TEXT PRIMARY KEY NOT NULL,
     value TEXT NOT NULL
   );`,
  // repeat_days holds one bit per weekday, Monday first. 0 means the task happens once.
  // done_on is the day the box was ticked, which can be later than the task's own date.
  `CREATE TABLE tasks (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     start_date TEXT NOT NULL,
     time TEXT NOT NULL,
     remind_minutes INTEGER CHECK (remind_minutes >= 0),
     repeat_days INTEGER NOT NULL DEFAULT 0 CHECK (repeat_days BETWEEN 0 AND 127)
   );
   CREATE TABLE task_completions (
     task_id INTEGER NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
     date TEXT NOT NULL,
     done_on TEXT NOT NULL,
     PRIMARY KEY (task_id, date)
   ) WITHOUT ROWID;`,
  // days holds one bit per weekday, Monday first, and is 0 for a class that happens once.
  // repeat_weeks is 0 for once, 1 for every week and 2 for every two weeks from start_date.
  `CREATE TABLE classes (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     room TEXT NOT NULL DEFAULT '',
     days INTEGER NOT NULL CHECK (days BETWEEN 0 AND 127),
     start_date TEXT NOT NULL,
     repeat_weeks INTEGER NOT NULL CHECK (repeat_weeks BETWEEN 0 AND 2),
     time TEXT NOT NULL,
     end_time TEXT NOT NULL,
     remind_minutes INTEGER CHECK (remind_minutes >= 0),
     color TEXT NOT NULL,
     CHECK (end_time > time),
     CHECK ((repeat_weeks = 0) = (days = 0))
   );`,
  // A class with repeat_weeks 0 is held on a list of dates, stored in order as '2026-11-10,2026-12-02'.
  `ALTER TABLE classes ADD COLUMN dates TEXT NOT NULL DEFAULT '';
   UPDATE classes SET dates = start_date WHERE repeat_weeks = 0;`,
  // Gives each day or date its own time and room, kept together as a JSON list in `sessions`.
  // Everything is copied across before the old table goes. To undo it, see docs/rollbacks.
  `CREATE TABLE classes_new (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     repeat_weeks INTEGER NOT NULL CHECK (repeat_weeks >= 0),
     start_date TEXT NOT NULL,
     sessions TEXT NOT NULL CHECK (json_valid(sessions)),
     remind_minutes INTEGER CHECK (remind_minutes >= 0),
     color TEXT NOT NULL
   );
   WITH weekdays (day) AS (VALUES (0), (1), (2), (3), (4), (5), (6))
   INSERT INTO classes_new (id, title, repeat_weeks, start_date, sessions, remind_minutes, color)
   SELECT c.id, c.title, c.repeat_weeks, c.start_date,
          CASE WHEN c.repeat_weeks = 0 THEN (
            SELECT json_group_array(json_object(
                     'day', d.value, 'time', c.time, 'endTime', c.end_time, 'room', c.room))
              FROM json_each('["' || replace(c.dates, ',', '","') || '"]') d
          ) ELSE (
            SELECT json_group_array(json_object(
                     'day', w.day, 'time', c.time, 'endTime', c.end_time, 'room', c.room))
              FROM weekdays w WHERE c.days & (1 << w.day)
          ) END,
          c.remind_minutes, c.color
     FROM classes c;
   DROP TABLE classes;
   ALTER TABLE classes_new RENAME TO classes;`,
  // Amounts are whole numbers of the smallest unit, such as pence. A balance is the opening
  // amount less the spending. A rate is what one unit is worth in the main currency.
  `CREATE TABLE accounts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     currency TEXT NOT NULL,
     opening INTEGER NOT NULL
   );
   CREATE TABLE spending (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     account_id INTEGER NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
     amount INTEGER NOT NULL CHECK (amount > 0),
     date TEXT NOT NULL,
     title TEXT NOT NULL DEFAULT '',
     category TEXT NOT NULL
   );
   CREATE INDEX spending_by_account ON spending (account_id);
   CREATE TABLE debts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     direction TEXT NOT NULL CHECK (direction IN ('owe', 'owed')),
     person TEXT NOT NULL,
     amount INTEGER NOT NULL CHECK (amount > 0),
     currency TEXT NOT NULL,
     reason TEXT NOT NULL DEFAULT '',
     remind_on TEXT,
     settled_on TEXT
   );
   CREATE TABLE rates (
     currency TEXT PRIMARY KEY NOT NULL,
     rate REAL NOT NULL CHECK (rate > 0)
   ) WITHOUT ROWID;`,
  // Spending becomes money in and out. opened_on is the day an account's balance history starts.
  // The app no longer converts between currencies, so the rates table is left as it is, unused.
  // To undo it, see docs/rollbacks.
  `ALTER TABLE spending RENAME TO transactions;
   DROP INDEX spending_by_account;
   CREATE INDEX transactions_by_account ON transactions (account_id);
   ALTER TABLE transactions ADD COLUMN
     direction TEXT NOT NULL DEFAULT 'out' CHECK (direction IN ('in', 'out'));
   ALTER TABLE accounts ADD COLUMN opened_on TEXT NOT NULL DEFAULT '';
   UPDATE accounts SET opened_on = coalesce(
     (SELECT min(date) FROM transactions WHERE account_id = accounts.id),
     date('now', 'localtime'));`,
  // Gives accounts already added a different color each, in the order of src/money/colors.ts.
  `ALTER TABLE accounts ADD COLUMN color TEXT NOT NULL DEFAULT 'green';
   UPDATE accounts SET color = CASE (SELECT count(*) FROM accounts other WHERE other.id < accounts.id) % 8
     WHEN 0 THEN 'green' WHEN 1 THEN 'blue' WHEN 2 THEN 'pink' WHEN 3 THEN 'orange'
     WHEN 4 THEN 'purple' WHEN 5 THEN 'red' WHEN 6 THEN 'violet' ELSE 'teal' END;`,
  // The money in or out a debt made when it started and when it was settled. Null when the
  // student chose not to change an account. Deleting that account clears these too.
  `ALTER TABLE debts ADD COLUMN start_entry INTEGER REFERENCES transactions (id) ON DELETE SET NULL;
   ALTER TABLE debts ADD COLUMN settle_entry INTEGER REFERENCES transactions (id) ON DELETE SET NULL;`,
  // updated_at is an ISO date and time. kcal is null when it was left out, and a meal that
  // is not eaten yet is only planned. To undo it, see docs/rollbacks.
  `CREATE TABLE notes (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     body TEXT NOT NULL,
     note_group TEXT NOT NULL CHECK (note_group IN ('study', 'home', 'other')),
     pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
     updated_at TEXT NOT NULL
   );
   CREATE TABLE meals (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     type TEXT NOT NULL CHECK (type IN ('breakfast', 'lunch', 'dinner', 'snack')),
     title TEXT NOT NULL,
     kcal INTEGER CHECK (kcal >= 0),
     date TEXT NOT NULL,
     eaten INTEGER NOT NULL CHECK (eaten IN (0, 1))
   );
   CREATE TABLE groceries (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     amount TEXT NOT NULL DEFAULT '',
     done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1))
   );`,
  // The note with its formatting. body keeps the same words as plain text. Null for notes
  // written before formatting was added.
  'ALTER TABLE notes ADD COLUMN html TEXT;',
  // When a note went to the trash, as an ISO date and time. Null for notes that are not in it.
  'ALTER TABLE notes ADD COLUMN deleted_at TEXT;',
  // Groceries move to the stock once bought, so `done` in groceries is no longer used. An
  // ingredient is in the stock when the names match; otherwise it is one to check by hand.
  // To undo it, see docs/rollbacks.
  `CREATE TABLE stock (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL COLLATE NOCASE UNIQUE,
     amount TEXT NOT NULL DEFAULT '',
     level TEXT NOT NULL DEFAULT 'in' CHECK (level IN ('in', 'low', 'out'))
   );
   CREATE TABLE purchases (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     stock_id INTEGER NOT NULL REFERENCES stock (id) ON DELETE CASCADE,
     date TEXT NOT NULL
   );
   CREATE INDEX purchases_by_stock ON purchases (stock_id);
   CREATE TABLE recipes (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     title TEXT NOT NULL,
     kcal INTEGER CHECK (kcal >= 0),
     method TEXT NOT NULL DEFAULT ''
   );
   CREATE TABLE recipe_items (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     recipe_id INTEGER NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     amount TEXT NOT NULL DEFAULT ''
   );
   CREATE INDEX recipe_items_by_recipe ON recipe_items (recipe_id);
   CREATE TABLE meal_recipes (
     meal_id INTEGER PRIMARY KEY NOT NULL REFERENCES meals (id) ON DELETE CASCADE,
     recipe_id INTEGER NOT NULL REFERENCES recipes (id) ON DELETE CASCADE
   );
   INSERT OR IGNORE INTO stock (title, amount)
     SELECT title, amount FROM groceries WHERE done = 1 ORDER BY id DESC;
   INSERT INTO purchases (stock_id, date) SELECT id, date('now', 'localtime') FROM stock;
   DELETE FROM groceries WHERE done = 1;`,
  // Gives groceries and stock a unit of their own. A saved '500 g' becomes 500 and g; anything
  // that does not start with a number stays as it was. To undo it, see docs/rollbacks.
  `ALTER TABLE groceries ADD COLUMN unit TEXT NOT NULL DEFAULT '';
   ALTER TABLE stock ADD COLUMN unit TEXT NOT NULL DEFAULT '';
   UPDATE groceries SET unit = trim(substr(amount, instr(amount, ' ') + 1)), amount = substr(amount, 1, instr(amount, ' ') - 1)
     WHERE amount GLOB '[0-9]* *';
   UPDATE stock SET unit = trim(substr(amount, instr(amount, ' ') + 1)), amount = substr(amount, 1, instr(amount, ' ') - 1)
     WHERE amount GLOB '[0-9]* *';`,
];

export async function migrate(
  db: SQLiteDatabase,
  steps: readonly string[] = migrations,
): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  if (current > steps.length) {
    throw new Error('This data was saved by a newer version of the app.');
  }

  for (let version = current; version < steps.length; version++) {
    // One transaction per step, so a failed upgrade leaves the data untouched.
    await db.withTransactionAsync(() => runStep(db, version, steps));
  }
}

/** Upgrades from `version` to the next one. Call it inside a transaction. */
export async function runStep(db: SQLiteDatabase, version: number, steps: readonly string[] = migrations) {
  await db.execAsync(steps[version]);
  // Pragmas cannot take bound values; this is always a whole number from a loop.
  await db.execAsync(`PRAGMA user_version = ${version + 1}`);
}
