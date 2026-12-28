import type { SQLiteDatabase } from 'expo-sqlite';

import * as foodDb from '@/db/food';
import { migrate, migrations } from '@/db/migrations';
import { type Meal, splitAmount } from '@/food/food';
import {
  availability,
  readRecipe,
  type Recipe,
  recipeHints,
  type RecipeInput,
  type StockItem,
  suggestGroceries,
  usualGap,
  withoutBought,
} from '@/food/stock';

import { createTestDb, rollBackTo } from './test-db';

const TODAY = '2027-01-11';
const recipe = (over: Partial<RecipeInput> = {}): RecipeInput => ({
  title: 'Curry',
  kcal: 600,
  method: 'Stir.',
  items: [{ title: 'rice', amount: '1 cup' }, { title: 'Basil', amount: '' }],
  ...over,
});
const item = (over: Partial<StockItem> = {}): StockItem => ({
  id: 1,
  title: 'Rice',
  amount: '1',
  unit: 'kg',
  level: 'in',
  boughtOn: [],
  ...over,
});

let db: SQLiteDatabase;
beforeEach(async () => {
  db = createTestDb();
  await migrate(db);
});

describe('buying', () => {
  it('moves a new item to the stock, and back', async () => {
    await foodDb.saveGrocery(db, { title: 'Rice', amount: '1', unit: 'kg' });
    const bought = await foodDb.buyGrocery(db, 1, TODAY);
    expect(await foodDb.loadGroceries(db)).toEqual([]);
    expect(await foodDb.loadStock(db)).toEqual([item({ boughtOn: [TODAY] })]);
    // A second tap finds nothing left to buy.
    expect(await foodDb.buyGrocery(db, 1, TODAY)).toBeNull();
    await foodDb.undoBuy(db, bought!);
    expect(await foodDb.loadGroceries(db)).toEqual([{ id: 1, title: 'Rice', amount: '1', unit: 'kg' }]);
    expect(await foodDb.loadStock(db)).toEqual([]);
  });

  it('refills an item already in the stock, and puts it back as it was', async () => {
    await foodDb.saveStock(db, { title: 'Rice', amount: '1', unit: 'kg', level: 'out' });
    const before = await foodDb.loadStock(db);
    await foodDb.saveGrocery(db, { title: 'rice', amount: '', unit: '' });
    const bought = await foodDb.buyGrocery(db, 1, TODAY);
    expect(await foodDb.loadStock(db)).toEqual([item({ boughtOn: [TODAY] })]);
    await foodDb.undoBuy(db, bought!);
    expect(await foodDb.loadStock(db)).toEqual(before);
    // A second tap changes nothing.
    await foodDb.undoBuy(db, bought!);
    expect(await foodDb.loadGroceries(db)).toHaveLength(1);
  });

  it.each([
    ['oldest first', true, [0, 1]],
    ['latest first', true, [1, 0]],
    ['oldest first, when new', false, [0, 1]],
    ['latest first, when new', false, [1, 0]],
  ])('undoes the same item bought twice, %s', async (_, stocked, order) => {
    if (stocked) await foodDb.saveStock(db, { title: 'Rice', amount: '1', unit: 'kg', level: 'out' });
    const before = await foodDb.loadStock(db);
    await foodDb.saveGrocery(db, { title: 'Rice', amount: '2', unit: 'kg' });
    await foodDb.saveGrocery(db, { title: 'rice', amount: '', unit: '' });
    let list = [(await foodDb.buyGrocery(db, 1, TODAY))!, (await foodDb.buyGrocery(db, 2, TODAY))!];
    const [first, second] = order.map((index) => list[index].purchaseId);
    for (const id of [first, second]) {
      const bought = list.find(({ purchaseId }) => purchaseId === id)!;
      await foodDb.undoBuy(db, bought);
      list = withoutBought(list, bought);
      // One of the two still counts.
      if (id === first) expect(await foodDb.loadStock(db)).toMatchObject([{ amount: '2', unit: 'kg', level: 'in', boughtOn: [TODAY] }]);
    }
    expect(await foodDb.loadStock(db)).toEqual(before);
    expect(await foodDb.loadGroceries(db)).toHaveLength(2);
  });

  it('leaves the stock alone when it was changed or deleted before the undo', async () => {
    await foodDb.saveStock(db, { title: 'Rice', amount: '', unit: '', level: 'out' });
    await foodDb.saveGrocery(db, { title: 'Rice', amount: '', unit: '' });
    const bought = (await foodDb.buyGrocery(db, 1, TODAY))!;
    await foodDb.saveStock(db, { title: 'Rice', amount: '', unit: '', level: 'low' }, 1);
    await foodDb.undoBuy(db, bought);
    expect(await foodDb.loadStock(db)).toMatchObject([{ level: 'low', boughtOn: [] }]);
    const again = (await foodDb.buyGrocery(db, 1, TODAY))!;
    await foodDb.deleteStock(db, 1);
    await foodDb.undoBuy(db, again);
    expect(await foodDb.loadStock(db)).toEqual([]);
    expect(await foodDb.loadGroceries(db)).toHaveLength(1);
  });
});

it('keeps recipes matched when a stock item is renamed, and to be checked once it is deleted', async () => {
  await foodDb.saveStock(db, { title: 'Rice', amount: '', unit: '', level: 'in' });
  await foodDb.saveRecipe(db, recipe());
  const [stocked] = await foodDb.loadStock(db);
  await foodDb.saveStock(db, { ...stocked, title: 'Brown rice' }, 1);
  const [saved] = await foodDb.loadRecipes(db);
  expect(saved.items).toEqual([{ title: 'Brown rice', amount: '1 cup' }, { title: 'Basil', amount: '' }]);
  expect(availability(saved.items[0], await foodDb.loadStock(db))).toBe('in');
  await foodDb.deleteStock(db, 1);
  expect(availability(saved.items[0], await foodDb.loadStock(db))).toBe('check');
});

it('changes and deletes a recipe, and keeps the meals made from it', async () => {
  await foodDb.saveRecipe(db, recipe());
  await foodDb.saveRecipe(db, recipe({ title: 'Stew', items: [{ title: 'Beans', amount: '' }] }), 1);
  expect(await foodDb.loadRecipes(db)).toEqual([
    { id: 1, ...recipe({ title: 'Stew', items: [{ title: 'Beans', amount: '' }] }) },
  ]);
  const meal = { type: 'lunch', title: 'Stew', kcal: null, date: TODAY, eaten: false, recipeId: 1 } as const;
  await foodDb.saveMeal(db, meal);
  expect(await foodDb.loadMeals(db)).toEqual([{ id: 1, ...meal }]);
  await foodDb.deleteRecipe(db, 1);
  expect(await foodDb.loadMeals(db)).toEqual([{ id: 1, ...meal, recipeId: null }]);
});

it('says what a recipe still needs', () => {
  const stock = [item(), item({ id: 2, title: 'Eggs', level: 'out' }), item({ id: 3, title: 'Oil', level: 'low' })];
  const items = ['Eggs', 'rice', 'Basil', 'Oil'].map((title) => ({ title, amount: '' }));
  expect(recipeHints({ items }, stock)).toEqual([
    { level: 'out', text: 'You might need Eggs' },
    { level: 'check', text: 'Check for Basil' },
  ]);
  expect(recipeHints({ items: [items[1], items[3]] }, stock)).toEqual([{ level: 'in', text: 'You have everything' }]);
  expect(recipeHints({ items: [] }, stock)).toEqual([]);
});

it('keeps an ingredient still being typed, and each one once', () => {
  const state = { title: ' Curry ', kcal: '', method: ' ', items: [{ title: 'Rice', amount: ' 1 cup ' }], draft: 'Basil ' };
  expect(readRecipe(state)).toEqual({
    title: 'Curry',
    kcal: null,
    method: '',
    items: [{ title: 'Rice', amount: '1 cup' }, { title: 'Basil', amount: '' }],
  });
  expect(readRecipe({ ...state, draft: 'RICE' })?.items).toHaveLength(1);
  expect(readRecipe({ ...state, title: ' ' })).toBeNull();
});

describe('suggestions', () => {
  const meal = (over: Partial<Meal> = {}): Meal => ({
    id: 1, type: 'dinner', title: 'Curry', kcal: null, date: TODAY, eaten: false, recipeId: 1, ...over,
  });
  const recipes: Recipe[] = [{ id: 1, ...recipe() }];
  const suggest = (stock: StockItem[], meals: Meal[] = [], groceries: string[] = []) =>
    suggestGroceries(
      { stock, meals, recipes, groceries: groceries.map((title, id) => ({ id, title, amount: '', unit: '' })) },
      TODAY,
    ).map(({ title, reason }) => `${title}: ${reason}`);

  it('puts planned meals first, then what is out, low and usually due', () => {
    const stock = [
      item({ id: 1, title: 'Milk', boughtOn: ['2026-12-28', '2027-01-04'] }),
      item({ id: 2, title: 'Oil', level: 'low' }),
      item({ id: 3, title: 'Eggs', level: 'out' }),
      item({ id: 4, title: 'Rice', level: 'low' }),
      item({ id: 5, title: 'Tea', boughtOn: ['2027-01-01'] }),
    ];
    expect(suggest(stock, [meal()])).toEqual([
      'Rice: Running low, needed for Curry',
      'Eggs: Out of stock',
      'Oil: Running low',
      'Milk: You usually buy this every 7 days',
    ]);
    expect(suggest(stock, [meal()], ['rice', 'eggs', 'oil', 'milk'])).toEqual([]);
  });

  it('ignores meals that are over', () => {
    const out = [item({ level: 'out' })];
    expect(suggest(out, [meal({ date: '2027-01-10' }), meal({ eaten: true })])).toEqual(['Rice: Out of stock']);
  });

  it('waits until an item is due', () => {
    expect(suggest([item({ boughtOn: ['2026-12-29', '2027-01-05'] })])).toEqual([]);
    expect(usualGap(['2027-01-01'])).toBeNull();
    expect(usualGap(['2027-01-01', '2027-01-03', '2027-01-11'])).toBe(5);
  });
});

it('moves bought groceries to the stock when upgrading, and back when rolling back', async () => {
  const old = createTestDb();
  await migrate(old, migrations.slice(0, 12));
  await old.execAsync(`INSERT INTO groceries (title, amount, done)
    VALUES ('Rice', '1 kg', 1), ('rice', '2 kg', 1), ('Eggs', '', 0), ('Oil', '', 1);
    INSERT INTO meals (type, title, date, eaten) VALUES ('lunch', 'Wrap', '${TODAY}', 1)`);
  await migrate(old);
  expect(await foodDb.loadGroceries(old)).toMatchObject([{ title: 'Eggs' }]);
  const stock = await foodDb.loadStock(old);
  expect(stock).toMatchObject([{ title: 'Oil' }, { title: 'rice', amount: '2', unit: 'kg', level: 'in' }]);
  expect(stock[1].boughtOn).toHaveLength(1);
  expect(await foodDb.loadMeals(old)).toMatchObject([{ title: 'Wrap', recipeId: null }]);

  await foodDb.saveStock(old, { ...stock[0], level: 'out' }, stock[0].id);
  await rollBackTo(old, 12);
  expect(await old.getAllAsync('SELECT title, done FROM groceries ORDER BY id')).toEqual([
    { title: 'Eggs', done: 0 },
    { title: 'rice', done: 1 },
  ]);
  await migrate(old);
  expect(await foodDb.loadStock(old)).toMatchObject([{ title: 'rice' }]);
});

it('splits saved amounts when upgrading, and joins them when rolling back', async () => {
  const amounts = ['500 g', '2 large bags', '1.5  kg', '500g', '3', 'a few', ''];
  const old = createTestDb();
  await migrate(old, migrations.slice(0, 13));
  for (const [index, amount] of amounts.entries()) {
    await old.runAsync('INSERT INTO groceries (title, amount) VALUES (?, ?)', `Item ${index}`, amount);
    await old.runAsync('INSERT INTO stock (title, amount) VALUES (?, ?)', `Item ${index}`, amount);
  }
  await migrate(old);
  const split = [['500', 'g'], ['2', 'large bags'], ['1.5', 'kg'], ['500g', ''], ['3', ''], ['a few', ''], ['', '']];
  for (const items of [await foodDb.loadGroceries(old), await foodDb.loadStock(old)]) {
    expect(items.map(({ amount, unit }) => [amount, unit])).toEqual(split);
  }
  // Amounts copied from a recipe are split the same way.
  expect(amounts.map(splitAmount).map(({ amount, unit }) => [amount, unit])).toEqual(split);
  await rollBackTo(old, 13);
  const rows = await old.getAllAsync<{ amount: string }>('SELECT amount FROM groceries ORDER BY id');
  expect(rows.map(({ amount }) => amount)).toEqual(amounts.map((amount) => amount.replace('  ', ' ')));
});
