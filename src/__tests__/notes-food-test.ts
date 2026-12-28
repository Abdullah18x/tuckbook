import type { SQLiteDatabase } from 'expo-sqlite';

import * as foodDb from '@/db/food';
import { migrate, migrations } from '@/db/migrations';
import { deleteNote, emptyTrash, loadNotes, loadTrash, restoreNote, saveNote, trashNote } from '@/db/notes';
import { eatenKcal, hadBefore, type Meal, nextMeal } from '@/food/food';
import { type MealFormState, readMeal } from '@/food/formState';
import { hasWords, htmlToText, sameHtml, textToHtml } from '@/notes/html';
import { findNotes, isBlank, type Note, type NoteInput, preview } from '@/notes/notes';

import { createTestDb, rollBackTo } from './test-db';

const TODAY = '2027-01-11';
const at = (hour: number) => new Date(2027, 0, 11, hour);
const note = (over: Partial<NoteInput> = {}): NoteInput => ({
  title: 'Lab kit',
  html: '<html>\n<p>Goggles, <b>blue</b> notebook</p>\n</html>',
  group: 'study',
  pinned: false,
  ...over,
});
const meal = (over: Partial<Meal> = {}): Meal => ({
  id: 1,
  type: 'lunch',
  title: 'Wrap',
  kcal: 520,
  date: TODAY,
  eaten: true,
  recipeId: null,
  ...over,
});

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

describe('notes', () => {
  it('lists pinned notes first, then the latest change', async () => {
    const old = await saveNote(db, note({ title: 'Old' }), at(8));
    await saveNote(db, note({ title: 'Pinned', pinned: true }), at(9));
    await saveNote(db, note({ title: 'New' }), at(10));
    const titles = async () => (await loadNotes(db)).map(({ title }) => title);
    expect(await titles()).toEqual(['Pinned', 'New', 'Old']);
    expect(await saveNote(db, note({ title: 'Old, changed' }), at(11), old)).toBe(old);
    expect(await titles()).toEqual(['Pinned', 'Old, changed', 'New']);
    await deleteNote(db, old);
    expect(await titles()).toEqual(['Pinned', 'New']);
  });

  it('keeps deleted notes in the trash until they are restored or deleted for good', async () => {
    for (const title of ['A', 'B', 'C', 'D']) await saveNote(db, note({ title }), at(8));
    const before = await loadNotes(db);
    await trashNote(db, 1, at(9));
    await trashNote(db, 2, at(10));
    await trashNote(db, 3, at(11));
    const titles = (notes: Note[]) => notes.map(({ title }) => title);
    expect(titles(await loadNotes(db))).toEqual(['D']);
    expect(titles(await loadTrash(db))).toEqual(['C', 'B', 'A']);
    await restoreNote(db, 2);
    expect(await loadNotes(db)).toEqual(before.filter(({ title }) => 'BD'.includes(title)));
    await deleteNote(db, 1);
    expect(titles(await loadTrash(db))).toEqual(['C']);
    await rollBackTo(db, 11);
    await migrate(db);
    expect(titles(await loadNotes(db))).toEqual(['D', 'C', 'B']);
    await trashNote(db, 3, at(12));
    await emptyTrash(db);
    expect([titles(await loadNotes(db)), await loadTrash(db)]).toEqual([['D', 'B'], []]);
  });

  it('finds notes by group and by every word', () => {
    const notes: Note[] = [
      { ...note(), id: 1, body: 'Goggles, blue notebook', updatedAt: '' },
      { ...note({ title: 'Moving', group: 'home' }), id: 2, body: 'Blue lamp', updatedAt: '' },
    ];
    const ids = (...args: [Parameters<typeof findNotes>[1], string]) => findNotes(notes, ...args).map(({ id }) => id);
    expect(ids('all', ' BLUE ')).toEqual([1, 2]);
    expect(ids('all', 'blue lab')).toEqual([1]);
    expect(ids('home', '')).toEqual([2]);
    expect(ids('other', 'blue')).toEqual([]);
  });

  it('uses the first line when there is no title', () => {
    expect(preview({ title: 'Lab kit', body: 'Goggles, blue notebook' })).toEqual({ title: 'Lab kit', body: 'Goggles, blue notebook' });
    expect(preview({ title: ' ', body: '\nMilk\n\nEggs' })).toEqual({ title: 'Milk', body: 'Eggs' });
  });
});

describe('formatted notes', () => {
  const list = `<html>
<h2>Trip</h2>
<p>Pack <b>light</b> &amp; <i>early</i></p>
<br>
<ul>
<li>Tent</li>
<li><u>Food</u></li>
</ul>
<ol>
<li>Book</li>
<li>Pay</li>
</ol>
<ul data-type="checkbox">
<li checked>Tickets</li>
<li>Visa</li>
</ul>
</html>`;

  it('turns into readable text', () => {
    expect(htmlToText(list).split('\n')).toEqual([
      'Trip', 'Pack light & early', '', '• Tent', '• Food', '1. Book', '2. Pay', '☑ Tickets', '☐ Visa',
    ]);
    expect(htmlToText('<ul><li><p>One</p></li><li><p>Two</p></li></ul>')).toBe('• One\n• Two');
    expect(htmlToText('<p>&lt;b&gt; &#39;&#x1F600; &nope;</p>')).toBe("<b> '😀 &nope;");
  });

  it('brings plain text through unchanged', () => {
    for (const text of ['', 'One', 'a < b & c > d', 'One\n\n  Two\n&amp;', '\nOne\n']) {
      expect(htmlToText(textToHtml(text))).toBe(text);
    }
  });

  it('knows an empty note, and one that only looks different', () => {
    expect(hasWords('<html>\n<ul>\n<li></li>\n</ul>\n<p>&nbsp;</p></html>')).toBe(false);
    expect(isBlank(note({ title: ' ', html: '' }))).toBe(true);
    expect(sameHtml('<html>\n<p>One</p>\n</html>', '<p>One</p>')).toBe(true);
    expect(sameHtml('<p>One</p>', '<p><b>One</b></p>')).toBe(false);
  });

  it('keeps notes from before formatting, and their words after a rollback', async () => {
    const old = createTestDb();
    await migrate(old, migrations.slice(0, 10));
    await old.runAsync(
      "INSERT INTO notes (title, body, note_group, updated_at) VALUES ('', 'a < b\nc', 'study', '2027-01-11T08:00:00.000Z')",
    );
    await migrate(old);
    expect(await loadNotes(old)).toMatchObject([{ body: 'a < b\nc', html: textToHtml('a < b\nc') }]);
    await saveNote(old, note({ html: list }), at(9), 1);
    expect(await loadNotes(old)).toMatchObject([{ body: htmlToText(list), html: list }]);
    await rollBackTo(old, 10);
    await migrate(old);
    expect(await loadNotes(old)).toMatchObject([{ body: htmlToText(list) }]);
  });
});

describe('meals', () => {
  it('saves, changes and deletes', async () => {
    const { id, ...input } = meal({ kcal: null, eaten: false });
    await foodDb.saveMeal(db, input);
    expect(await foodDb.loadMeals(db)).toEqual([{ id, ...input }]);
    await foodDb.setMealEaten(db, 1, true);
    await foodDb.saveMeal(db, { ...input, title: 'Soup', kcal: 0, eaten: true }, 1);
    expect(await foodDb.loadMeals(db)).toEqual([{ id, ...input, title: 'Soup', kcal: 0, eaten: true }]);
    await foodDb.deleteMeal(db, 1);
    expect(await foodDb.loadMeals(db)).toEqual([]);
  });

  it('adds up only what was eaten', () => {
    expect(eatenKcal([meal(), meal({ kcal: 350 }), meal({ kcal: null }), meal({ eaten: false })])).toBe(870);
    expect(eatenKcal([meal({ kcal: null }), meal({ eaten: false })])).toBeNull();
    expect(eatenKcal([meal({ kcal: 0 })])).toBe(0);
  });

  it('shows the next planned meal, then any that was missed', () => {
    const planned = [
      meal({ id: 1, type: 'dinner', eaten: false }),
      meal({ id: 2, type: 'breakfast', eaten: false }),
      meal({ id: 3, type: 'lunch' }),
    ];
    expect(nextMeal(planned, at(8))?.id).toBe(2);
    expect(nextMeal(planned, at(12))?.id).toBe(1);
    expect(nextMeal(planned.slice(1), at(20))?.id).toBe(2);
    expect(nextMeal(planned.slice(2), at(8))).toBeNull();
  });

  it('suggests each earlier meal once, with its latest calories', () => {
    const meals = [
      meal({ id: 1, title: 'Oats', kcal: 300, date: '2027-01-09' }),
      meal({ id: 2, title: 'oats', kcal: 350, date: '2027-01-10' }),
      meal({ id: 3, title: 'Wrap', date: '2027-01-08' }),
    ];
    expect(hadBefore(meals, '').map(({ id }) => id)).toEqual([2, 3]);
    expect(hadBefore(meals, ' OA').map(({ id }) => id)).toEqual([2]);
    expect(hadBefore(meals, 'Oats')).toEqual([]);
  });

  it('reads the form, and only plans a day still to come', () => {
    const state: MealFormState = { title: ' Pasta ', type: 'dinner', when: 'eaten', date: TODAY, kcal: '580', recipeId: 3 };
    const saved = { title: 'Pasta', type: 'dinner', date: TODAY, kcal: 580, eaten: true, recipeId: 3 };
    expect(readMeal(state, TODAY)).toEqual(saved);
    expect(readMeal({ ...state, date: '2027-01-12', kcal: '' }, TODAY)).toEqual({
      ...saved,
      date: '2027-01-12',
      kcal: null,
      eaten: false,
    });
    expect(readMeal({ ...state, when: 'planned' }, TODAY)?.eaten).toBe(false);
    expect(readMeal({ ...state, title: ' ' }, TODAY)).toBeNull();
  });
});

it('can be rolled back and upgraded again', async () => {
  await saveNote(db, note(), at(8));
  await rollBackTo(db, 9);
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 9 });
  await migrate(db);
  expect(await loadNotes(db)).toEqual([]);
});
