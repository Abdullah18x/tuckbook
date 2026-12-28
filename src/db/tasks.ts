import type { SQLiteDatabase } from 'expo-sqlite';

import type { Completion } from '@/tasks/agenda';
import type { DateKey, Task, TaskInput } from '@/tasks/schedule';

/** Every task that can still appear, plus the ticks needed to draw them. */
export async function loadTasks(db: SQLiteDatabase, today: DateKey) {
  const tasks = await db.getAllAsync<Task>(
    `SELECT id, title, start_date AS startDate, time,
            remind_minutes AS remindMinutes, repeat_days AS repeatDays
       FROM tasks t
      WHERE repeat_days <> 0 OR start_date >= ?
         OR NOT EXISTS (
              SELECT 1 FROM task_completions c
               WHERE c.task_id = t.id AND c.date = t.start_date AND c.done_on <> ?)`,
    today,
    today,
  );
  const completions = await db.getAllAsync<Completion>(
    `SELECT task_id AS taskId, date, done_on AS doneOn
       FROM task_completions WHERE date >= ? OR done_on = ?`,
    today,
    today,
  );
  return { tasks, completions };
}

export async function insertTask(db: SQLiteDatabase, task: TaskInput) {
  await db.runAsync(
    `INSERT INTO tasks (title, start_date, time, remind_minutes, repeat_days)
     VALUES (?, ?, ?, ?, ?)`,
    task.title,
    task.startDate,
    task.time,
    task.remindMinutes,
    task.repeatDays,
  );
}

export async function updateTask(db: SQLiteDatabase, id: number, task: TaskInput) {
  await db.runAsync(
    `UPDATE tasks SET title = ?, start_date = ?, time = ?, remind_minutes = ?, repeat_days = ?
      WHERE id = ?`,
    task.title,
    task.startDate,
    task.time,
    task.remindMinutes,
    task.repeatDays,
    id,
  );
}

export async function deleteTask(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM tasks WHERE id = ?', id);
}

export async function setTaskDone(
  db: SQLiteDatabase,
  id: number,
  date: DateKey,
  done: boolean,
  today: DateKey,
) {
  if (done) {
    await db.runAsync(
      'INSERT OR REPLACE INTO task_completions (task_id, date, done_on) VALUES (?, ?, ?)',
      id,
      date,
      today,
    );
  } else {
    await db.runAsync('DELETE FROM task_completions WHERE task_id = ? AND date = ?', id, date);
  }
}
