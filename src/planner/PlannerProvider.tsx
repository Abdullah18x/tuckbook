import { type SQLiteDatabase, useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { type Backup, createBackup, restoreBackup } from '@/backup/backup';
import { type ClassInput, type ClassItem, planClassReminders } from '@/classes/schedule';
import { deleteClass, insertClass, loadClasses, updateClass } from '@/db/classes';
import * as foodDb from '@/db/food';
import * as moneyDb from '@/db/money';
import { deleteNote, emptyTrash, loadNotes, loadTrash, restoreNote, saveNote, trashNote } from '@/db/notes';
import { deleteTask, insertTask, loadTasks, setTaskDone, updateTask } from '@/db/tasks';
import type { Grocery, GroceryInput, Meal, MealInput } from '@/food/food';
import type { Bought, Recipe, RecipeInput, StockInput, StockItem } from '@/food/stock';
import {
  type AccountInput,
  type Debt,
  type DebtInput,
  type MoneyData,
  planDebtReminders,
  type TransactionInput,
} from '@/money/money';
import type { RangeChoice } from '@/money/range';
import type { DeletedNote, Note, NoteInput } from '@/notes/notes';
import {
  getReminderAccess,
  type ReminderAccess,
  REMINDER_LIMIT,
  requestExactReminders,
  requestReminderAccess,
  syncReminders,
} from '@/planner/notifications';
import { soonest } from '@/planner/reminders';
import { type Completion, planTaskReminders } from '@/tasks/agenda';
import { type DateKey, type Task, type TaskInput, toDateKey } from '@/tasks/schedule';
import { useNow } from '@/planner/useNow';

/** The things that can have reminders. */
type Planned = { tasks: Task[]; completions: Completion[]; classes: ClassItem[]; debts: Debt[] };
type FoodData = { meals: Meal[]; groceries: Grocery[]; stock: StockItem[]; recipes: Recipe[] };
type PlannerData = Planned & MoneyData & FoodData & { notes: Note[]; trash: DeletedNote[] };

async function loadPlanned(db: SQLiteDatabase): Promise<Planned> {
  const tasks = await loadTasks(db, toDateKey(new Date()));
  return { ...tasks, classes: await loadClasses(db), debts: await moneyDb.loadDebts(db) };
}

const loadPlanner = async (db: SQLiteDatabase): Promise<PlannerData> => ({
  ...(await loadPlanned(db)),
  ...(await moneyDb.loadMoney(db)),
  notes: await loadNotes(db),
  trash: await loadTrash(db),
  meals: await foodDb.loadMeals(db),
  groceries: await foodDb.loadGroceries(db),
  stock: await foodDb.loadStock(db),
  recipes: await foodDb.loadRecipes(db),
});

const planReminders = ({ tasks, completions, classes, debts }: Planned, now: Date) =>
  soonest(
    [
      ...planTaskReminders(tasks, completions, now),
      ...planClassReminders(classes, now),
      ...planDebtReminders(debts, now),
    ],
    REMINDER_LIMIT,
  );

type PlannerValue = PlannerData & {
  now: Date;
  today: DateKey;
  /** Null until the phone has answered. */
  reminderAccess: ReminderAccess | null;
  /** True when the phone refused to book reminders. */
  reminderError: boolean;
  saveTask: (task: TaskInput, id?: number) => Promise<void>;
  deleteTask: (id: number) => Promise<void>;
  saveClass: (item: ClassInput, id?: number) => Promise<void>;
  deleteClass: (id: number) => Promise<void>;
  setDone: (id: number, date: DateKey, done: boolean) => Promise<void>;
  saveAccount: (item: AccountInput, id?: number) => Promise<void>;
  deleteAccount: (id: number) => Promise<void>;
  saveTransaction: (item: TransactionInput, id?: number) => Promise<void>;
  deleteTransaction: (id: number) => Promise<void>;
  saveDebt: (item: DebtInput, id?: number) => Promise<void>;
  deleteDebt: (id: number) => Promise<void>;
  setRange: (range: RangeChoice) => Promise<void>;
  /** Returns the note's id, so a new note can be saved again. */
  saveNote: (note: NoteInput, id?: number) => Promise<number>;
  /** Moves a note to the trash, where it can be restored. */
  trashNote: (id: number) => Promise<void>;
  restoreNote: (id: number) => Promise<void>;
  /** Deletes a note for good. */
  deleteNote: (id: number) => Promise<void>;
  emptyTrash: () => Promise<void>;
  saveMeal: (meal: MealInput, id?: number) => Promise<void>;
  setMealEaten: (id: number, eaten: boolean) => Promise<void>;
  deleteMeal: (id: number) => Promise<void>;
  saveGrocery: (item: GroceryInput, id?: number) => Promise<void>;
  deleteGrocery: (id: number) => Promise<void>;
  /** Moves an item to the stock. Returns what undoing it needs, or null if it was already gone. */
  buyGrocery: (id: number) => Promise<Bought | null>;
  undoBuy: (bought: Bought) => Promise<void>;
  saveStock: (item: StockInput, id?: number) => Promise<void>;
  deleteStock: (id: number) => Promise<void>;
  saveRecipe: (recipe: RecipeInput, id?: number) => Promise<void>;
  deleteRecipe: (id: number) => Promise<void>;
  makeBackup: () => Promise<Backup>;
  markBackedUp: () => Promise<void>;
  /** Replaces everything. If it fails, nothing has changed. */
  restore: (backup: Backup) => Promise<void>;
  allowReminders: () => Promise<boolean>;
  allowExactReminders: () => Promise<void>;
};

const PlannerContext = createContext<PlannerValue | null>(null);

export function usePlanner(): PlannerValue {
  const value = useContext(PlannerContext);
  if (!value) throw new Error('usePlanner needs PlannerProvider');
  return value;
}

/** Runs jobs one at a time, in order. A job that fails does not stop the next one. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T,>(job: () => Promise<T>): Promise<T> => {
    const result = last.then(job);
    last = result.catch(() => {});
    return result;
  };
}

export function PlannerProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const now = useNow();
  const today = toDateKey(now);
  const [data, setData] = useState<PlannerData | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reminderAccess, setReminderAccess] = useState<ReminderAccess | null>(null);
  const [reminderError, setReminderError] = useState(false);
  const [syncInTurn] = useState(createQueue);
  // Every read and write takes its turn here. Otherwise one could land in the middle of
  // another's transaction, such as reading while a backup is being restored.
  const [inTurn] = useState(createQueue);

  /**
   * Rereads everything planned, then updates the phone's reminders in the background.
   * Updates run one at a time, and a reminder problem never blocks a save.
   */
  const refresh = useCallback(
    async (rebook = false) => {
      setData(await inTurn(() => loadPlanner(db)));
      syncInTurn(async () => {
        try {
          // Read again: another change may have been saved while this job waited.
          const latest = await inTurn(() => loadPlanned(db));
          await syncReminders(planReminders(latest, new Date()), rebook);
          setReminderAccess(await getReminderAccess());
          setReminderError(false);
        } catch {
          setReminderError(true);
        }
      });
    },
    [db, inTurn, syncInTurn],
  );

  useEffect(() => {
    const reload = async () => {
      try {
        await refresh();
      } catch (error) {
        setLoadError(error);
      }
    };
    reload();
    // Reopening also covers a changed time zone or notification setting.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [refresh, today]);

  const actions = useMemo(() => {
    const change = async (job: () => Promise<unknown>) => {
      await inTurn(job);
      await refresh();
    };
    const today = () => toDateKey(new Date());
    return {
      saveTask: (task: TaskInput, id?: number) =>
        change(() => (id === undefined ? insertTask(db, task) : updateTask(db, id, task))),
      deleteTask: (id: number) => change(() => deleteTask(db, id)),
      saveClass: (item: ClassInput, id?: number) =>
        change(() => (id === undefined ? insertClass(db, item) : updateClass(db, id, item))),
      deleteClass: (id: number) => change(() => deleteClass(db, id)),
      setDone: (id: number, date: DateKey, done: boolean) =>
        change(() => setTaskDone(db, id, date, done, today())),
      saveAccount: (item: AccountInput, id?: number) =>
        change(() =>
          id === undefined ? moneyDb.insertAccount(db, item, today()) : moneyDb.updateAccount(db, id, item),
        ),
      deleteAccount: (id: number) => change(() => moneyDb.deleteAccount(db, id)),
      saveTransaction: (item: TransactionInput, id?: number) =>
        change(() => moneyDb.saveTransaction(db, item, id)),
      deleteTransaction: (id: number) => change(() => moneyDb.deleteTransaction(db, id)),
      saveDebt: (item: DebtInput, id?: number) => change(() => moneyDb.saveDebt(db, item, today(), id)),
      deleteDebt: (id: number) => change(() => moneyDb.deleteDebt(db, id)),
      setRange: (range: RangeChoice) => change(() => moneyDb.setRange(db, range)),
      saveNote: async (note: NoteInput, id?: number) => {
        const saved = await inTurn(() => saveNote(db, note, new Date(), id));
        await refresh();
        return saved;
      },
      trashNote: (id: number) => change(() => trashNote(db, id, new Date())),
      restoreNote: (id: number) => change(() => restoreNote(db, id)),
      emptyTrash: () => change(() => emptyTrash(db)),
      deleteNote: (id: number) => change(() => deleteNote(db, id)),
      saveMeal: (meal: MealInput, id?: number) => change(() => foodDb.saveMeal(db, meal, id)),
      setMealEaten: (id: number, eaten: boolean) => change(() => foodDb.setMealEaten(db, id, eaten)),
      deleteMeal: (id: number) => change(() => foodDb.deleteMeal(db, id)),
      saveGrocery: (item: GroceryInput, id?: number) => change(() => foodDb.saveGrocery(db, item, id)),
      deleteGrocery: (id: number) => change(() => foodDb.deleteGrocery(db, id)),
      buyGrocery: async (id: number) => {
        const bought = await inTurn(() => foodDb.buyGrocery(db, id, today()));
        await refresh();
        return bought;
      },
      undoBuy: (bought: Bought) => change(() => foodDb.undoBuy(db, bought)),
      saveStock: (item: StockInput, id?: number) => change(() => foodDb.saveStock(db, item, id)),
      deleteStock: (id: number) => change(() => foodDb.deleteStock(db, id)),
      saveRecipe: (recipe: RecipeInput, id?: number) => change(() => foodDb.saveRecipe(db, recipe, id)),
      deleteRecipe: (id: number) => change(() => foodDb.deleteRecipe(db, id)),
      makeBackup: () => inTurn(() => createBackup(db, new Date())),
      markBackedUp: () => change(() => moneyDb.setLastBackup(db, today())),
      restore: (backup: Backup) =>
        change(() =>
          restoreBackup(db, backup, async () => {
            await moneyDb.setLastBackup(db, toDateKey(new Date(backup.createdAt)));
            // Make sure the app can open the result before keeping it.
            planReminders(await loadPlanner(db), new Date());
          }),
        ),
      allowReminders: async () => {
        const allowed = await requestReminderAccess();
        await refresh();
        return allowed;
      },
      allowExactReminders: async () => {
        await requestExactReminders();
        await refresh(true);
      },
    };
  }, [db, inTurn, refresh]);

  const value = useMemo(
    () => (data ? { ...data, ...actions, now, today, reminderAccess, reminderError } : null),
    [data, actions, now, today, reminderAccess, reminderError],
  );

  // Hand a failed read to the app's error screen.
  if (loadError) throw loadError;
  if (!value) return null;
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}
