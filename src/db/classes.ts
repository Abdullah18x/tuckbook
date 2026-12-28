import type { SQLiteDatabase } from 'expo-sqlite';

import type { ClassInput, ClassItem } from '@/classes/schedule';

type ClassRow = Omit<ClassItem, 'sessions'> & { sessions: string };

export async function loadClasses(db: SQLiteDatabase): Promise<ClassItem[]> {
  const rows = await db.getAllAsync<ClassRow>(
    `SELECT id, title, repeat_weeks AS repeatWeeks, start_date AS startDate, sessions,
            remind_minutes AS remindMinutes, color
       FROM classes`,
  );
  return rows.map((row) => ({ ...row, sessions: JSON.parse(row.sessions) }));
}

const values = (item: ClassInput) => [
  item.title,
  item.repeatWeeks,
  item.startDate,
  JSON.stringify(item.sessions),
  item.remindMinutes,
  item.color,
];

export async function insertClass(db: SQLiteDatabase, item: ClassInput) {
  await db.runAsync(
    `INSERT INTO classes (title, repeat_weeks, start_date, sessions, remind_minutes, color)
     VALUES (?, ?, ?, ?, ?, ?)`,
    ...values(item),
  );
}

export async function updateClass(db: SQLiteDatabase, id: number, item: ClassInput) {
  await db.runAsync(
    `UPDATE classes
        SET title = ?, repeat_weeks = ?, start_date = ?, sessions = ?, remind_minutes = ?, color = ?
      WHERE id = ?`,
    ...values(item),
    id,
  );
}

export async function deleteClass(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM classes WHERE id = ?', id);
}
