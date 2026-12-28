import { hasWords, sameHtml } from '@/notes/html';

export const noteGroups = [
  { value: 'study', label: 'Study' },
  { value: 'home', label: 'Home' },
  { value: 'other', label: 'Other' },
] as const;

export type NoteGroup = (typeof noteGroups)[number]['value'];

export type NoteInput = {
  title: string;
  /** The body with its formatting. */
  html: string;
  group: NoteGroup;
  pinned: boolean;
};
/** `body` is the same text without formatting, and `updatedAt` is an ISO date and time. */
export type Note = NoteInput & { id: number; body: string; updatedAt: string };
/** A note in the trash. */
export type DeletedNote = Note & { deletedAt: string };

export const groupLabel = (group: NoteGroup) => noteGroups.find(({ value }) => value === group)?.label ?? 'Other';

export const isBlank = ({ title, html }: NoteInput) => !title.trim() && !hasWords(html);

export const sameNote = (a: NoteInput, b: NoteInput) =>
  a.title === b.title && sameHtml(a.html, b.html) && a.group === b.group && a.pinned === b.pinned;

/** What to show in the list. A note without a title uses its first line instead. */
export function preview({ title, body }: Pick<Note, 'title' | 'body'>): { title: string; body: string } {
  if (title.trim()) return { title: title.trim(), body: body.trim() };
  const [first, ...rest] = body.trim().split('\n');
  return { title: first, body: rest.join('\n').trim() };
}

/** The notes in a group that contain every word searched for, in the order given. */
export function findNotes(notes: Note[], group: NoteGroup | 'all', search: string): Note[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return notes.filter((note) => {
    const text = `${note.title}\n${note.body}`.toLowerCase();
    return (group === 'all' || note.group === group) && words.every((word) => text.includes(word));
  });
}
