import type { SQLiteDatabase } from 'expo-sqlite';

import { htmlToText, textToHtml } from '@/notes/html';
import type { DeletedNote, Note, NoteInput } from '@/notes/notes';

const COLUMNS = `id, title, body, html, note_group AS "group", pinned, updated_at AS updatedAt, deleted_at AS deletedAt`;
type Row = Omit<Note, 'pinned' | 'html'> & { pinned: number; html: string | null; deletedAt: string | null };

const toNote = ({ deletedAt, ...row }: Row): Note => ({
  ...row,
  html: row.html ?? textToHtml(row.body),
  pinned: row.pinned === 1,
});

/** Pinned notes first, then the most recently changed. Leaves out the trash. */
export async function loadNotes(db: SQLiteDatabase): Promise<Note[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT ${COLUMNS} FROM notes WHERE deleted_at IS NULL ORDER BY pinned DESC, updated_at DESC, id DESC`,
  );
  return rows.map(toNote);
}

/** Most recently deleted first. */
export async function loadTrash(db: SQLiteDatabase): Promise<DeletedNote[]> {
  const rows = await db.getAllAsync<Row & { deletedAt: string }>(
    `SELECT ${COLUMNS} FROM notes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC`,
  );
  return rows.map((row) => ({ ...toNote(row), deletedAt: row.deletedAt }));
}

/** Returns the note's id, which is new when none was given. */
export async function saveNote(db: SQLiteDatabase, note: NoteInput, now: Date, id?: number): Promise<number> {
  const values = [note.title, htmlToText(note.html), note.html, note.group, note.pinned ? 1 : 0, now.toISOString()];
  if (id !== undefined) {
    await db.runAsync(
      'UPDATE notes SET title = ?, body = ?, html = ?, note_group = ?, pinned = ?, updated_at = ? WHERE id = ?',
      ...values,
      id,
    );
    return id;
  }
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO notes (title, body, html, note_group, pinned, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    ...values,
  );
  return lastInsertRowId;
}

export async function trashNote(db: SQLiteDatabase, id: number, now: Date) {
  await db.runAsync('UPDATE notes SET deleted_at = ? WHERE id = ?', now.toISOString(), id);
}

export async function restoreNote(db: SQLiteDatabase, id: number) {
  await db.runAsync('UPDATE notes SET deleted_at = NULL WHERE id = ?', id);
}

/** Deletes a note for good. */
export async function deleteNote(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM notes WHERE id = ?', id);
}

export async function emptyTrash(db: SQLiteDatabase) {
  await db.runAsync('DELETE FROM notes WHERE deleted_at IS NOT NULL');
}
