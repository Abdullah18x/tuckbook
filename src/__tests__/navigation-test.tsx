import { act, screen, userEvent } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { AppState } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

import * as backupFiles from '@/backup/files';
import { migrate } from '@/db/migrations';
import { loadClasses } from '@/db/classes';
import { loadGroceries, loadMeals, loadRecipes, loadStock, saveMeal, saveRecipe, saveStock } from '@/db/food';
import { insertAccount, loadMoney, saveTransaction } from '@/db/money';
import { loadNotes, loadTrash, saveNote } from '@/db/notes';
import { getThemePreference, setThemePreference } from '@/db/settings';
import { insertTask, loadTasks } from '@/db/tasks';
import * as notifications from '@/planner/notifications';
import { addDays, formatFullDay, monthStart, toDateKey } from '@/tasks/schedule';

import { createTestDb } from './test-db';

let mockDb: SQLiteDatabase;

jest.mock('expo-sqlite', () => ({
  SQLiteProvider: ({ children }: { children: React.ReactNode }) => children,
  useSQLiteContext: () => mockDb,
}));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@/planner/notifications', () => ({
  REMINDER_LIMIT: 60,
  getReminderAccess: jest.fn(async () => 'allowed'),
  requestReminderAccess: jest.fn(async () => true),
  requestExactReminders: jest.fn(async () => {}),
  syncReminders: jest.fn(async () => {}),
}));

// The real editor is native, so this stands in for it. It keeps one bold or plain paragraph.
jest.mock('react-native-enriched-html', () => {
  const React = jest.requireActual('react');
  const { TextInput } = jest.requireActual('react-native');
  return {
    EnrichedTextInput: ({ ref, defaultValue, onChangeHtml, onChangeState, accessibilityLabel }: any) => {
      const [text, setText] = React.useState(defaultValue.replace(/<[^>]*>/g, '').trim());
      const [bold, setBold] = React.useState(false);
      const update = (nextText: string, nextBold: boolean) => {
        setText(nextText);
        setBold(nextBold);
        onChangeHtml({ nativeEvent: { value: nextBold ? `<p><b>${nextText}</b></p>` : `<p>${nextText}</p>` } });
        const off = { isActive: false, isConflicting: false, isBlocking: false };
        const names = ['italic', 'underline', 'strikeThrough', 'h2', 'unorderedList', 'orderedList', 'checkboxList'];
        onChangeState({
          nativeEvent: { ...Object.fromEntries(names.map((name) => [name, off])), bold: { ...off, isActive: nextBold } },
        });
      };
      React.useImperativeHandle(ref, () => ({ toggleBold: () => update(text, !bold) }));
      return React.createElement(TextInput, {
        accessibilityLabel,
        value: text,
        onChangeText: (next: string) => update(next, bold),
      });
    },
  };
});

// Swiping is native too. This shows the row with its button already uncovered.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({
  __esModule: true,
  default: ({ children, renderRightActions }: any) => [children, renderRightActions()],
}));

jest.mock('@/backup/files', () => ({
  hasSeparateShare: true,
  saveBackupFile: jest.fn(async () => true),
  shareBackupFile: jest.fn(async () => {}),
  pickBackupFile: jest.fn(async () => null),
}));

const api = jest.mocked(notifications);
const files = jest.mocked(backupFiles);
const today = () => toDateKey(new Date());
const press = async (role: 'tab' | 'button' | 'radio' | 'checkbox' | 'switch', name: string | RegExp) =>
  userEvent.press(await screen.findByRole(role, { name }));
const addToday = (title: string) =>
  insertTask(mockDb, { title, startDate: today(), time: '23:59', remindMinutes: 10, repeatDays: 0 });

beforeEach(async () => {
  jest.clearAllMocks();
  mockDb = createTestDb();
  await migrate(mockDb);
});

it('opens on Today', async () => {
  await renderRouter('./src/app');
  expect(await screen.findByText('Nothing planned today')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Today' })).toBeSelected();
});

it.each([
  ['Timetable', 'No routines yet'],
  ['Notes', 'No notes yet'],
  ['Money', 'No accounts yet'],
  ['Food', 'No meals yet'],
])('opens the %s tab', async (tab, text) => {
  await renderRouter('./src/app');
  await press('tab', tab);
  expect(await screen.findByText(text)).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: tab })).toBeSelected();
});

it('saves the chosen appearance and returns to Today', async () => {
  await renderRouter('./src/app');
  await press('button', 'Settings');
  await press('radio', 'Dark');
  expect(await screen.findByRole('radio', { name: 'Dark', checked: true })).toBeOnTheScreen();
  expect(await getThemePreference(mockDb)).toBe('dark');
  await press('button', 'Back');
  expect(await screen.findByText('Nothing planned today')).toBeOnTheScreen();
});

it('adds a task with a custom reminder and custom days', async () => {
  await renderRouter('./src/app');
  await press('button', 'Add task');
  await userEvent.type(await screen.findByLabelText('What needs doing?'), 'Revise');

  const custom = () => screen.getAllByRole('radio', { name: 'Custom' });
  await userEvent.press(custom()[0]);
  await press('radio', 'Hours');
  const amount = screen.getByLabelText('How long before');
  await userEvent.clear(amount);
  await userEvent.type(amount, '3');

  await userEvent.press(custom()[1]);
  for (const day of screen.getAllByRole('checkbox', { checked: true })) await userEvent.press(day);
  await press('button', 'Save task');
  expect(await screen.findByText('Pick at least one day.')).toBeOnTheScreen();

  for (const day of ['Tuesday', 'Thursday', 'Saturday']) await press('checkbox', day);
  await press('button', 'Save task');
  expect((await screen.findAllByText('Revise')).length).toBeGreaterThan(0);
  expect((await loadTasks(mockDb, today())).tasks).toEqual([
    expect.objectContaining({ title: 'Revise', remindMinutes: 180, repeatDays: 0b0101010 }),
  ]);
  expect(api.requestReminderAccess).toHaveBeenCalled();
});

it('ticks a task off and undoes it', async () => {
  await addToday('Pack bag');
  await renderRouter('./src/app');
  await press('checkbox', 'Pack bag');
  expect(await screen.findByText('1 of 1 done')).toBeOnTheScreen();
  await press('checkbox', 'Pack bag');
  expect(await screen.findByText('0 of 1 done')).toBeOnTheScreen();
});

it('changes a task, then deletes it after asking', async () => {
  await addToday('Pack bag');
  await renderRouter('./src/app');
  await press('button', /^Edit Pack bag/);
  const title = await screen.findByDisplayValue('Pack bag');
  await userEvent.clear(title);
  await userEvent.type(title, 'Pack suitcase');
  await press('button', 'Save task');
  await press('button', /^Edit Pack suitcase/);
  await press('button', 'Delete task');
  expect((await loadTasks(mockDb, today())).tasks).toHaveLength(1);
  await press('button', 'Delete');
  expect(await screen.findByText('Nothing planned today')).toBeOnTheScreen();
  expect((await loadTasks(mockDb, today())).tasks).toHaveLength(0);
});

it('adds, changes and deletes a routine', async () => {
  await renderRouter('./src/app');
  await press('tab', 'Timetable');
  await press('button', 'Add routine');
  await userEvent.type(await screen.findByLabelText('Routine name'), 'Statistics');
  await userEvent.type(screen.getByLabelText(/notes, optional$/), 'Room 204');
  await press('radio', 'Every other week');
  expect(await screen.findByText('Every 2 weeks')).toBeOnTheScreen();
  await press('button', 'More weeks');
  await press('radio', 'This week');
  await press('radio', '30 min before');
  await press('button', 'Save routine');

  await press('button', /^Edit Statistics, .*Room 204/);
  expect(await loadClasses(mockDb)).toEqual([
    expect.objectContaining({
      title: 'Statistics',
      repeatWeeks: 3,
      remindMinutes: 30,
      sessions: [expect.objectContaining({ room: 'Room 204' })],
    }),
  ]);
  expect(await screen.findByText('Every 3 weeks')).toBeOnTheScreen();
  await press('radio', 'Pink');
  await press('button', 'Save routine');

  // It is off for two weeks, then back.
  await press('button', 'Next week');
  expect(await screen.findByText('A free day')).toBeOnTheScreen();
  await press('button', 'Next week');
  expect(await screen.findByText('A free day')).toBeOnTheScreen();
  await press('button', 'Next week');
  await press('button', /^Edit Statistics/);
  await press('button', 'Delete routine');
  await press('button', 'Delete');
  expect(await screen.findByText('No routines yet')).toBeOnTheScreen();
  expect(await loadClasses(mockDb)).toEqual([]);
});

it('gives each picked date its own time and notes', async () => {
  const full = (key: string) => new RegExp(`^${formatFullDay(key)}`);
  const first = today();
  const second = monthStart(first, 1);
  await renderRouter('./src/app');
  await press('tab', 'Timetable');
  await press('button', 'Add routine');
  await userEvent.type(await screen.findByLabelText('Routine name'), 'Workshop');
  await userEvent.press((await screen.findAllByRole('radio', { name: 'Custom' }))[0]);
  await press('button', full(first));
  await userEvent.type(await screen.findByLabelText(/notes, optional$/), '204');

  // The new date starts with the same room, then gets its own.
  await press('button', 'Next month');
  await press('button', full(second));
  const rooms = await screen.findAllByLabelText(/notes, optional$/);
  expect(rooms.map((room) => room.props.value)).toEqual(['204', '204']);
  await userEvent.clear(rooms[1]);
  await userEvent.type(rooms[1], '205');
  await userEvent.press(screen.getAllByRole('button', { name: /, starts, / })[1]);
  await press('radio', 'PM');
  await press('button', '2 o’clock');
  await press('button', '45 minutes');
  await press('button', 'One minute later');
  await press('button', 'Done');
  await press('button', 'Save routine');

  expect(await screen.findByRole('button', { name: /^Edit Workshop.*204/ })).toBeOnTheScreen();
  expect((await loadClasses(mockDb))[0].sessions).toEqual([
    { day: first, time: '09:00', endTime: '10:00', room: '204' },
    { day: second, time: '14:46', endTime: '15:46', room: '205' },
  ]);
});

it('leaves the time alone when the clock is cancelled', async () => {
  await renderRouter('./src/app');
  await press('tab', 'Timetable');
  await press('button', 'Add routine');
  const before = (await screen.findByRole('button', { name: /, starts, / })).props.accessibilityLabel;
  await press('button', before);
  await press('button', '5 o’clock');
  await press('button', 'Cancel');
  expect(await screen.findByRole('button', { name: before })).toBeOnTheScreen();
});

it('offers midnight and noon on a 24-hour clock', async () => {
  await renderRouter('./src/app');
  // After renderRouter, which swaps in its own Date.
  const spy = jest.spyOn(Date.prototype, 'toLocaleTimeString').mockImplementation(function (this: Date) {
    return String(this.getHours());
  });
  await press('button', 'Add task');
  await press('button', /^Time, /);
  expect(screen.queryByRole('radio', { name: 'PM' })).toBeNull();
  await press('button', '00 o’clock');
  expect(await screen.findByRole('button', { name: 'Hour, 00' })).toBeOnTheScreen();
  await press('button', 'Hour, 00');
  await press('button', '12 o’clock');
  expect(await screen.findByRole('button', { name: 'Hour, 12' })).toBeOnTheScreen();
  spy.mockRestore();
});

it('shows timed tasks in the timetable', async () => {
  await addToday('Pack bag');
  await renderRouter('./src/app');
  await press('tab', 'Timetable');
  expect(await screen.findByRole('button', { name: /^Edit task Pack bag/ })).toBeOnTheScreen();
});

it('keeps the task and says so when reminders fail', async () => {
  api.syncReminders.mockRejectedValue(new Error('no alarms'));
  await addToday('Pack bag');
  await renderRouter('./src/app');
  expect(await screen.findByText(/Everything you added is saved/)).toBeOnTheScreen();
  expect(screen.getByRole('checkbox', { name: 'Pack bag' })).toBeOnTheScreen();
  api.syncReminders.mockResolvedValue();
});

it('explains when notifications are off', async () => {
  api.getReminderAccess.mockResolvedValueOnce('off');
  await addToday('Pack bag');
  await renderRouter('./src/app');
  expect(await screen.findByText(/Notifications are off/)).toBeOnTheScreen();
});

const field = (name: string | RegExp) => screen.findByLabelText(name);

const choose = async (name: RegExp) => {
  await press('button', 'Add');
  await userEvent.press(await screen.findByRole('menuitem', { name }));
};

it('adds an account, an expense, money in and a debt', async () => {
  await renderRouter('./src/app');
  await press('tab', 'Money');
  await press('button', 'Add');
  expect((await screen.findAllByRole('menuitem')).map((item) => item.props.accessibilityLabel)).toEqual([
    'Add account',
    'Add debt or loan',
  ]);
  await userEvent.press(screen.getByRole('menuitem', { name: 'Add account' }));
  await userEvent.type(await field('Account name'), 'Current');
  await userEvent.type(await field(/^Balance now/), '100');
  await press('button', /^Currency, /);
  await press('radio', 'GBP, British pounds');
  expect(screen.getByRole('radio', { name: 'Green', checked: true })).toBeOnTheScreen();
  await press('radio', 'Orange');
  await press('button', 'Save account');
  expect((await loadMoney(mockDb)).accounts[0].color).toBe('orange');

  await choose(/^Add expense/);
  await press('button', 'Save expense');
  expect(await screen.findByText('Enter an amount, such as 12.50.')).toBeOnTheScreen();
  await userEvent.type(await field(/^You spent/), '6.80');
  await userEvent.type(await field('What for'), 'Lunch');
  await press('button', 'Save expense');
  expect(await screen.findByRole('button', { name: 'Edit Current, £93.20' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Edit Lunch, −£6.80' })).toBeOnTheScreen();

  await choose(/^Add expense/);
  await press('radio', 'Money in');
  await userEvent.type(await field(/^You got/), '50');
  await press('button', 'Save money in');
  expect(await screen.findByRole('button', { name: 'Edit Current, £143.20' })).toBeOnTheScreen();
  // Both graphs agree on the difference.
  expect(screen.getByText('+£43.20')).toBeOnTheScreen();
  expect(screen.getByText('Today, +£43.20 from money in and out')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Edit Pay, +£50.00' })).toBeOnTheScreen();

  await choose(/^Add debt or loan/);
  await press('radio', 'Owed to me');
  await userEvent.type(await field(/^They owe you/), '25');
  await userEvent.type(await field('Who'), 'Sam');
  await press('radio', 'In a week');
  expect(screen.getByRole('radio', { name: 'Current', checked: true })).toBeOnTheScreen();
  await press('button', 'Save debt');
  expect(await screen.findByRole('button', { name: 'Edit Current, £118.20' })).toBeOnTheScreen();
  // The entry opens the debt it belongs to. Skipping leaves the balance alone.
  await press('button', 'Edit Lent to Sam, −£25.00');
  await press('radio', 'Don’t change a balance');
  await press('button', 'Save debt');
  expect(await screen.findByRole('button', { name: 'Edit Current, £143.20' })).toBeOnTheScreen();
  await press('button', /^Edit, Sam owes you, £25.00/);
  expect(api.requestReminderAccess).toHaveBeenCalled();
  await press('radio', 'Settled');
  // It asks again, starting from the choice made before.
  expect(await screen.findByText('Paid back into')).toBeOnTheScreen();
  expect(screen.getAllByRole('radio', { name: 'Don’t change a balance', checked: true })).toHaveLength(2);
  await press('button', 'Save debt');
  expect(await screen.findByText('Everything is settled.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Edit Current, £143.20' })).toBeOnTheScreen();
  await press('button', 'Show settled debts (1)');
  expect(await screen.findByText('Settled today')).toBeOnTheScreen();

  // Deleting an expense puts the money back.
  await press('button', /^Edit Lunch/);
  await press('button', 'Delete entry');
  await press('button', 'Delete');
  expect(await screen.findByRole('button', { name: 'Edit Current, £150.00' })).toBeOnTheScreen();
});

it('keeps currencies and accounts apart, over the chosen dates', async () => {
  const day = today();
  const lastYear = addDays(day, -365);
  for (const [name, currency] of [['Current', 'GBP'], ['Trip', 'EUR'], ['Savings', 'GBP']]) {
    await insertAccount(mockDb, { name, currency, opening: 10000, color: 'green' }, lastYear);
  }
  const spend = (accountId: number, amount: number, date: string) =>
    saveTransaction(mockDb, { accountId, direction: 'out', amount, date, title: '', category: 'food' });
  await spend(1, 1000, day);
  await spend(2, 700, day);
  await spend(3, 250, day);
  await spend(1, 4000, addDays(day, -10));
  await renderRouter('./src/app');
  await press('tab', 'Money');
  // £50 and £97.50 make the pounds total. Euros stay out of it.
  expect((await screen.findAllByText('£147.50')).length).toBeGreaterThan(0);

  await press('button', 'Change filters');
  await press('radio', 'Recent');
  await press('radio', 'Weeks');
  await press('button', 'Fewer');
  await press('button', 'Fewer');
  await press('button', 'Done');
  // The filters close, and the graphs cover the last week.
  expect(await screen.findByText('Out £12.50')).toBeOnTheScreen();
  expect(screen.queryByRole('radio', { name: 'Recent' })).toBeNull();
  expect(screen.getByText('GBP, all accounts')).toBeOnTheScreen();
  expect((await loadMoney(mockDb)).range).toEqual({ kind: 'last', count: 1, unit: 'weeks' });
  expect(screen.getByText('−£12.50')).toBeOnTheScreen();
  // Each account has its own line in the graph.
  expect(screen.getByText('Current £50.00')).toBeOnTheScreen();
  expect(screen.getByText('Savings £97.50')).toBeOnTheScreen();

  await press('radio', 'By account');
  expect(screen.getAllByText('£10.00').length).toBeGreaterThan(0);
  const filter = async (...steps: ['radio' | 'button', string][]) => {
    await press('button', 'Change filters');
    for (const [role, name] of steps) await press(role, name);
    await press('button', 'Done');
  };
  await filter(['radio', 'Savings']);
  expect(await screen.findByText('Out £2.50')).toBeOnTheScreen();
  expect(screen.getByText('GBP, Savings')).toBeOnTheScreen();
  await filter(['radio', 'EUR']);
  expect(await screen.findByText('Out €7.00')).toBeOnTheScreen();
  expect(screen.getByText('EUR, Trip')).toBeOnTheScreen();
  await filter(['radio', 'GBP'], ['button', 'Earlier dates']);
  expect(await screen.findByText('Out £40.00')).toBeOnTheScreen();

  // Cancelling leaves the graphs alone.
  await press('button', 'Change filters');
  await press('radio', 'EUR');
  await press('button', 'Cancel');
  expect(await screen.findByText('Out £40.00')).toBeOnTheScreen();
});

it('saves a backup and restores it', async () => {
  await addToday('Essay');
  await setThemePreference(mockDb, 'dark');
  await renderRouter('./src/app');
  await press('button', 'Settings');
  await press('button', 'Save backup');
  expect(await screen.findByText(/^Saved as tuckbook-.*\.json\.$/)).toBeOnTheScreen();
  expect((await loadMoney(mockDb)).lastBackupOn).toBe(today());
  const [, text] = files.saveBackupFile.mock.calls[0];

  await press('radio', 'Light');
  await press('button', 'Back');
  await press('button', /^Edit Essay/);
  await press('button', 'Delete task');
  await press('button', 'Delete');
  expect(await screen.findByText('Nothing planned today')).toBeOnTheScreen();

  await press('button', 'Settings');
  files.pickBackupFile.mockResolvedValueOnce('something else');
  await press('button', 'Restore');
  expect(await screen.findByText('This isn’t a Tuckbook backup file.')).toBeOnTheScreen();

  files.pickBackupFile.mockResolvedValueOnce(text);
  await press('button', 'Restore');
  expect(await screen.findByText(/: 1 task\.$/)).toBeOnTheScreen();
  await press('button', 'Replace everything');
  expect(await screen.findByText('Your backup is restored.')).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Dark', checked: true })).toBeOnTheScreen();
  await press('button', 'Back');
  expect(await screen.findByRole('button', { name: /^Edit Essay/ })).toBeOnTheScreen();
});

describe('notes', () => {
  const written = { title: 'Lab kit', html: '<p>Goggles</p>', group: 'study' as const, pinned: false };

  it('saves a new note once, even when leaving with Back', async () => {
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', 'New note');
    await userEvent.type(await screen.findByLabelText('Note'), 'Ask Sam');
    await press('switch', 'Pin to the top');
    await press('radio', 'Home');
    await press('button', 'Back');
    expect(await screen.findByRole('button', { name: 'Open Ask Sam, Pinned, Home' })).toBeOnTheScreen();
    expect(await loadNotes(mockDb)).toMatchObject([{ title: '', body: 'Ask Sam', group: 'home', pinned: true }]);

    await press('button', /^Open Ask Sam/);
    await userEvent.type(await screen.findByLabelText('Title'), 'Van');
    await press('button', 'Save note');
    expect(await screen.findByRole('button', { name: /^Open Van/ })).toBeOnTheScreen();
    expect(await loadNotes(mockDb)).toMatchObject([{ title: 'Van', body: 'Ask Sam' }]);
  });

  it('keeps formatting', async () => {
    await saveNote(mockDb, written, new Date());
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', /^Open Lab kit/);
    await press('switch', 'Bold');
    expect(await screen.findByRole('switch', { name: 'Bold', checked: true })).toBeOnTheScreen();
    await press('button', 'Back');
    await screen.findByText('1 note');
    expect(await loadNotes(mockDb)).toMatchObject([{ body: 'Goggles', html: '<p><b>Goggles</b></p>' }]);
  });

  it('says so when a note cannot be saved, then saves it on another try', async () => {
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', 'New note');
    await userEvent.type(await screen.findByLabelText('Note'), 'Ask Sam');
    const runAsync = jest.spyOn(mockDb, 'runAsync').mockRejectedValue(new Error('Disk full'));
    await press('button', 'Save note');
    expect(await screen.findByText('That could not be saved. Please try again.')).toBeOnTheScreen();
    runAsync.mockRestore();
    await press('button', 'Save note');
    expect(await screen.findByText('1 note')).toBeOnTheScreen();
    expect(await loadNotes(mockDb)).toMatchObject([{ body: 'Ask Sam' }]);
  });

  it('notices when saves in the background failed', async () => {
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', 'New note');
    const body = await screen.findByLabelText('Note');
    // Jest's React Native setup already replaces this with a mock. The editor was the last to use it.
    const background = jest.mocked(AppState.addEventListener).mock.calls.at(-1)![1];
    const failures: ((error: Error) => void)[] = [];
    const runAsync = jest
      .spyOn(mockDb, 'runAsync')
      .mockImplementation(() => new Promise((_, reject) => failures.push(reject)));
    const fail = () => act(async () => failures.shift()!(new Error('Disk full')));

    // Two versions are sent, and both fail while Save is waiting.
    await userEvent.type(body, 'A');
    await act(async () => background('background'));
    await userEvent.type(body, 'B');
    await act(async () => background('background'));
    await press('button', 'Save note');
    await fail();
    await fail();
    expect(await screen.findByText('That could not be saved. Please try again.')).toBeOnTheScreen();

    // Going back to the first version must save it, not assume it was kept.
    runAsync.mockRestore();
    await userEvent.clear(body);
    await userEvent.type(body, 'A');
    await press('button', 'Save note');
    expect(await screen.findByText('1 note')).toBeOnTheScreen();
    expect(await loadNotes(mockDb)).toMatchObject([{ body: 'A' }]);
  });

  it('does not trash an old version when the latest words could not be saved', async () => {
    await saveNote(mockDb, written, new Date());
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', /^Open Lab kit/);
    const body = await screen.findByLabelText('Note');
    const background = jest.mocked(AppState.addEventListener).mock.calls.at(-1)![1];
    let fail = (_: Error) => {};
    const runAsync = jest.spyOn(mockDb, 'runAsync').mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        }),
    );
    // This save is still running when Delete is pressed, and only then fails.
    await userEvent.type(body, ' and coat');
    await act(async () => background('background'));
    await press('button', 'Delete note');
    await act(async () => fail(new Error('Disk full')));
    expect(await screen.findByText('That could not be saved. Please try again.')).toBeOnTheScreen();
    expect(await loadTrash(mockDb)).toEqual([]);
    runAsync.mockRestore();
    await press('button', 'Delete note');
    expect(await screen.findByText('No notes yet')).toBeOnTheScreen();
    expect(await loadTrash(mockDb)).toMatchObject([{ body: 'Goggles and coat' }]);
  });

  it('can delete a note that was just emptied', async () => {
    await saveNote(mockDb, written, new Date());
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', /^Open Lab kit/);
    await userEvent.clear(await screen.findByLabelText('Title'));
    await userEvent.clear(screen.getByLabelText('Note'));
    await press('button', 'Delete note');
    expect(await screen.findByText('No notes yet')).toBeOnTheScreen();
    expect(await loadTrash(mockDb)).toMatchObject([{ title: 'Lab kit', body: 'Goggles' }]);
  });

  it('does not keep an empty note, or change one that was only read', async () => {
    const saved = await saveNote(mockDb, written, new Date(2026, 0, 1));
    const before = await loadNotes(mockDb);
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', 'New note');
    await press('button', 'Save note');
    expect(await screen.findByText('Write something first.')).toBeOnTheScreen();
    await press('button', 'Back');
    await press('button', /^Open Lab kit/);
    await press('button', 'Back');
    await screen.findByText('1 note');
    expect(saved).toBe(1);
    expect(await loadNotes(mockDb)).toEqual(before);
  });

  it('searches, filters, deletes and restores', async () => {
    await saveNote(mockDb, written, new Date());
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('radio', 'Home');
    expect(await screen.findByText('No notes in this group.')).toBeOnTheScreen();
    await press('radio', 'All');
    await press('button', 'Search notes');
    await userEvent.type(screen.getByLabelText('Search notes'), 'lamp');
    expect(await screen.findByText('No notes match that search.')).toBeOnTheScreen();
    await press('button', 'Close search');
    await press('button', /^Open Lab kit/);
    await userEvent.type(await screen.findByLabelText('Title'), ' list');
    await press('button', 'Delete note');
    expect(await screen.findByText('No notes yet')).toBeOnTheScreen();
    expect(await loadNotes(mockDb)).toEqual([]);

    await press('button', 'Trash');
    await press('button', 'Restore Lab kit list');
    expect(await screen.findByText(/^The trash is empty/)).toBeOnTheScreen();
    await press('button', 'Back');
    expect(await screen.findByRole('button', { name: /^Open Lab kit list/ })).toBeOnTheScreen();
  });

  it('deletes from the list, and for good only after asking', async () => {
    await saveNote(mockDb, written, new Date());
    await saveNote(mockDb, { ...written, title: 'Books' }, new Date());
    await renderRouter('./src/app');
    await press('tab', 'Notes');
    await press('button', 'Delete Lab kit');
    expect(await screen.findByText('1 note')).toBeOnTheScreen();
    await press('button', 'Delete Books');
    expect(await screen.findByText('No notes yet')).toBeOnTheScreen();
    await press('button', 'Trash');
    await press('button', 'Delete Books for good');
    await press('button', 'Keep');
    expect(await loadTrash(mockDb)).toHaveLength(2);
    await press('button', 'Clear all');
    expect(await screen.findByText(/^Delete all 2 notes for good\?/)).toBeOnTheScreen();
    await press('button', 'Delete');
    expect(await screen.findByText(/^The trash is empty/)).toBeOnTheScreen();
    expect(await loadTrash(mockDb)).toEqual([]);
  });
});

describe('food', () => {
  it('adds a meal, using one from before', async () => {
    await saveMeal(mockDb, { type: 'lunch', title: 'Wrap', kcal: 520, date: addDays(today(), -1), eaten: true, recipeId: null });
    await renderRouter('./src/app');
    await press('tab', 'Food');
    await press('button', 'Add breakfast');
    await press('button', 'Save meal');
    expect(await screen.findByText('Add a name for this meal.')).toBeOnTheScreen();
    await press('button', 'Use Wrap, 520 kcal');
    await press('button', 'Save meal');
    expect(await screen.findByText('520 kcal so far today')).toBeOnTheScreen();
    expect((await loadMeals(mockDb))[1]).toMatchObject({ type: 'breakfast', kcal: 520, date: today(), eaten: true });

    await press('checkbox', 'Ate Wrap');
    await press('button', 'I ate this');
    expect(await screen.findByRole('checkbox', { name: 'Ate Wrap', checked: true })).toBeOnTheScreen();
    await press('button', /^Edit Wrap/);
    await press('button', 'Delete meal');
    await press('button', 'Delete');
    expect(await screen.findByText('No meals yet')).toBeOnTheScreen();
  });

  it('plans tomorrow', async () => {
    await renderRouter('./src/app');
    await press('tab', 'Food');
    await press('button', 'Plan tomorrow');
    await press('button', 'Add dinner');
    expect(await screen.findByText(/saved as a plan/)).toBeOnTheScreen();
    await userEvent.type(screen.getByLabelText('What is it?'), 'Curry');
    await userEvent.type(screen.getByLabelText('Calories'), '6a10');
    await press('button', 'Save meal');
    expect(await screen.findByRole('button', { name: 'Edit Curry, Dinner, planned, 610 kcal' })).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: 'Ate Curry' })).toBeNull();
    expect(await loadMeals(mockDb)).toMatchObject([
      { type: 'dinner', kcal: 610, date: addDays(today(), 1), eaten: false },
    ]);
  });

  it('keeps a grocery list', async () => {
    await renderRouter('./src/app');
    await press('tab', 'Food');
    await press('radio', 'Groceries');
    await userEvent.type(await screen.findByLabelText('Item'), 'Rice');
    await userEvent.type(screen.getByLabelText('Amount, optional'), '1');
    await userEvent.type(screen.getByLabelText('Unit, optional'), 'kg');
    await press('button', 'Add item');
    expect(await screen.findByText('1 left to buy')).toBeOnTheScreen();
    expect(screen.getByLabelText('Item')).toHaveDisplayValue('');

    await press('button', 'Edit Rice, 1 kg');
    const amount = await screen.findByLabelText('Amount');
    await userEvent.clear(amount);
    await userEvent.clear(screen.getByLabelText('Unit'));
    await press('button', 'Save item');
    await screen.findByRole('button', { name: 'Edit Rice' });

    await press('checkbox', 'Rice');
    expect(await screen.findByText('Moved to your stock')).toBeOnTheScreen();
    expect(await loadGroceries(mockDb)).toEqual([]);
    expect(await loadStock(mockDb)).toMatchObject([{ title: 'Rice', level: 'in', boughtOn: [today()] }]);
    await press('checkbox', 'Rice');
    expect(await screen.findByText('1 left to buy')).toBeOnTheScreen();
    expect(await loadStock(mockDb)).toEqual([]);
  });

  it('keeps the stock, and suggests what is out', async () => {
    await renderRouter('./src/app');
    await press('tab', 'Food');
    await press('radio', 'Stock');
    await userEvent.type(await screen.findByLabelText('Item'), 'Rice');
    await press('button', 'Add item');
    await press('button', 'Rice: In stock');
    await press('button', 'Rice: Running low');
    expect(await screen.findByText('1 out of stock')).toBeOnTheScreen();
    await userEvent.type(screen.getByLabelText('Item'), 'rice');
    await press('button', 'Add item');
    expect(await screen.findByText('Rice is already in your list below.')).toBeOnTheScreen();

    await press('radio', 'Groceries');
    await press('button', 'Add Rice to groceries');
    expect(await screen.findByText('1 left to buy')).toBeOnTheScreen();
    expect(screen.queryByText('You might need')).toBeNull();

    await press('radio', 'Stock');
    await press('button', 'Edit Rice');
    await press('button', 'Delete item');
    await press('button', 'Delete');
    expect(await screen.findByText('Nothing in stock')).toBeOnTheScreen();
  });

  it('adds a recipe from the stock and by hand, then changes and deletes it', async () => {
    await saveStock(mockDb, { title: 'Rice', amount: '', unit: '', level: 'in' });
    await renderRouter('./src/app');
    await press('tab', 'Food');
    await press('radio', 'Recipes');
    await press('button', 'Add recipe');
    await press('button', 'Save recipe');
    expect(await screen.findByText('Add a name for this recipe.')).toBeOnTheScreen();
    await userEvent.type(screen.getByLabelText('What do you make?'), 'Curry');
    await press('button', 'Use Rice');
    await userEvent.type(screen.getByLabelText('Amount of Rice, optional'), '1 cup');
    await userEvent.type(screen.getByLabelText('Add an ingredient'), 'Basil');
    // Still in the box, not added with the plus.
    await press('button', 'Save recipe');
    await press('button', 'Edit Curry, 2 ingredients, Check for Basil');
    expect(await loadRecipes(mockDb)).toMatchObject([
      { title: 'Curry', items: [{ title: 'Rice', amount: '1 cup' }, { title: 'Basil', amount: '' }] },
    ]);
    await press('button', 'Remove Basil');
    await press('button', 'Save recipe');
    await press('button', 'Edit Curry, 1 ingredient, You have everything');
    await press('button', 'Delete recipe');
    await press('button', 'Delete');
    expect(await screen.findByText('No recipes yet')).toBeOnTheScreen();
  });

  it('plans a meal from a recipe, and asks what is left after eating it', async () => {
    await saveStock(mockDb, { title: 'Rice', amount: '', unit: '', level: 'in' });
    await saveStock(mockDb, { title: 'Eggs', amount: '6', unit: '', level: 'out' });
    const items = ['Rice', 'Eggs', 'Basil'].map((title) => ({ title, amount: '' }));
    await saveRecipe(mockDb, { title: 'Fried rice', kcal: 450, method: '', items });
    await renderRouter('./src/app');
    await press('tab', 'Food');
    await press('button', 'Add lunch');
    await press('button', /^Use Fried rice, 3 ingredients, 450 kcal, You might need Eggs, Check for Basil/);
    expect(await screen.findByText('Out of stock')).toBeOnTheScreen();
    expect(screen.getByText('Check for it')).toBeOnTheScreen();
    expect(screen.getByText('In stock')).toBeOnTheScreen();
    await press('button', 'Add Eggs to groceries');
    expect(await screen.findByText('Out of stock, on your grocery list')).toBeOnTheScreen();
    expect(await loadGroceries(mockDb)).toMatchObject([{ title: 'Eggs' }]);
    await press('radio', 'Plan for later');
    await press('button', 'Save meal');
    expect(await screen.findByText('You might need Eggs')).toBeOnTheScreen();
    expect(await loadMeals(mockDb)).toMatchObject([{ title: 'Fried rice', kcal: 450, eaten: false, recipeId: 1 }]);

    await press('checkbox', 'Ate Fried rice');
    expect(await screen.findByText('Did you use anything up?')).toBeOnTheScreen();
    expect(screen.queryByText('You might need Eggs')).toBeNull();
    await press('button', 'Rice: In stock');
    await screen.findByRole('button', { name: 'Rice: Running low' });
    await press('button', 'Done');
    expect(screen.queryByText('Did you use anything up?')).toBeNull();
    expect((await loadStock(mockDb)).map(({ level }) => level)).toEqual(['out', 'low']);
  });
});
