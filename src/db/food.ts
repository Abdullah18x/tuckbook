import type { SQLiteDatabase } from 'expo-sqlite';

import { formatAmount, type Grocery, type GroceryInput, type Meal, type MealInput } from '@/food/food';
import {
  type Bought,
  findByName,
  type Ingredient,
  type Recipe,
  type RecipeInput,
  sameName,
  type StockInput,
  type StockItem,
} from '@/food/stock';
import type { DateKey } from '@/tasks/schedule';

export async function loadMeals(db: SQLiteDatabase): Promise<Meal[]> {
  const rows = await db.getAllAsync<Omit<Meal, 'eaten'> & { eaten: number }>(
    `SELECT id, type, title, kcal, date, eaten, recipe_id AS recipeId
       FROM meals LEFT JOIN meal_recipes ON meal_id = id ORDER BY date, id`,
  );
  return rows.map((row) => ({ ...row, eaten: row.eaten === 1 }));
}

export async function saveMeal(db: SQLiteDatabase, meal: MealInput, id?: number) {
  const values = [meal.type, meal.title, meal.kcal, meal.date, meal.eaten ? 1 : 0];
  await db.withTransactionAsync(async () => {
    let mealId = id;
    if (mealId === undefined) {
      const result = await db.runAsync(
        'INSERT INTO meals (type, title, kcal, date, eaten) VALUES (?, ?, ?, ?, ?)',
        ...values,
      );
      mealId = result.lastInsertRowId;
    } else {
      await db.runAsync(
        'UPDATE meals SET type = ?, title = ?, kcal = ?, date = ?, eaten = ? WHERE id = ?',
        ...values,
        mealId,
      );
    }
    await db.runAsync('DELETE FROM meal_recipes WHERE meal_id = ?', mealId);
    if (meal.recipeId !== null) {
      await db.runAsync('INSERT INTO meal_recipes (meal_id, recipe_id) VALUES (?, ?)', mealId, meal.recipeId);
    }
  });
}

export async function setMealEaten(db: SQLiteDatabase, id: number, eaten: boolean) {
  await db.runAsync('UPDATE meals SET eaten = ? WHERE id = ?', eaten ? 1 : 0, id);
}

export async function deleteMeal(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM meals WHERE id = ?', id);
}

export const loadGroceries = (db: SQLiteDatabase) =>
  db.getAllAsync<Grocery>('SELECT id, title, amount, unit FROM groceries ORDER BY id');

export async function saveGrocery(db: SQLiteDatabase, item: GroceryInput, id?: number) {
  if (id === undefined) {
    await db.runAsync('INSERT INTO groceries (title, amount, unit) VALUES (?, ?, ?)', item.title, item.amount, item.unit);
  } else {
    await db.runAsync(
      'UPDATE groceries SET title = ?, amount = ?, unit = ? WHERE id = ?',
      item.title,
      item.amount,
      item.unit,
      id,
    );
  }
}

export async function deleteGrocery(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM groceries WHERE id = ?', id);
}

/** Moves an item to the stock. Null when it is no longer on the list, such as after a double tap. */
export async function buyGrocery(db: SQLiteDatabase, id: number, today: DateKey): Promise<Bought | null> {
  let bought: Bought | null = null;
  await db.withTransactionAsync(async () => {
    const grocery = (await loadGroceries(db)).find((item) => item.id === id);
    if (!grocery) return;
    const before = findByName(await loadStock(db), grocery.title) ?? null;
    // An item bought without an amount keeps the one from last time.
    const { amount, unit } = before && !formatAmount(grocery) ? before : grocery;
    const after = { title: before?.title ?? grocery.title, amount, unit };
    let stockId = before?.id;
    if (stockId === undefined) {
      const added = await db.runAsync('INSERT INTO stock (title, amount, unit) VALUES (?, ?, ?)', after.title, amount, unit);
      stockId = added.lastInsertRowId;
    } else {
      await db.runAsync("UPDATE stock SET amount = ?, unit = ?, level = 'in' WHERE id = ?", amount, unit, stockId);
    }
    const purchase = await db.runAsync('INSERT INTO purchases (stock_id, date) VALUES (?, ?)', stockId, today);
    await deleteGrocery(db, id);
    bought = { grocery, stockId, purchaseId: purchase.lastInsertRowId, before, after };
  });
  return bought;
}

/**
 * Puts an item back on the grocery list, and the stock back as it was. The stock is left
 * alone if it was changed or bought again since. Doing it twice is the same as once.
 */
export async function undoBuy(db: SQLiteDatabase, { grocery, stockId, purchaseId, before, after }: Bought) {
  await db.withTransactionAsync(async () => {
    const { id, title, amount, unit } = grocery;
    if ((await loadGroceries(db)).some((item) => item.id === id)) return;
    await db.runAsync('INSERT INTO groceries (id, title, amount, unit) VALUES (?, ?, ?, ?)', id, title, amount, unit);
    await db.runAsync('DELETE FROM purchases WHERE id = ?', purchaseId);

    const later = await db.getFirstAsync('SELECT id FROM purchases WHERE stock_id = ? AND id > ?', stockId, purchaseId);
    const now = (await loadStock(db)).find((item) => item.id === stockId);
    const changed =
      now?.title !== after.title || now.amount !== after.amount || now.unit !== after.unit || now.level !== 'in';
    if (later || changed) return;
    if (before) {
      await db.runAsync(
        'UPDATE stock SET amount = ?, unit = ?, level = ? WHERE id = ?',
        before.amount,
        before.unit,
        before.level,
        stockId,
      );
    } else {
      await deleteStock(db, stockId);
    }
  });
}

export async function loadStock(db: SQLiteDatabase): Promise<StockItem[]> {
  const rows = await db.getAllAsync<Omit<StockItem, 'boughtOn'>>(
    'SELECT id, title, amount, unit, level FROM stock ORDER BY title',
  );
  const purchases = await db.getAllAsync<{ stockId: number; date: DateKey }>(
    'SELECT DISTINCT stock_id AS stockId, date FROM purchases ORDER BY date',
  );
  return rows.map((row) => ({
    ...row,
    boughtOn: purchases.filter(({ stockId }) => stockId === row.id).map(({ date }) => date),
  }));
}

/** Renaming an item also renames it in recipes, so they still match. */
export async function saveStock(db: SQLiteDatabase, item: StockInput, id?: number) {
  if (id === undefined) {
    await db.runAsync(
      'INSERT INTO stock (title, amount, unit, level) VALUES (?, ?, ?, ?)',
      item.title,
      item.amount,
      item.unit,
      item.level,
    );
    return;
  }
  await db.withTransactionAsync(async () => {
    const before = (await loadStock(db)).find((saved) => saved.id === id);
    await db.runAsync(
      'UPDATE stock SET title = ?, amount = ?, unit = ?, level = ? WHERE id = ?',
      item.title,
      item.amount,
      item.unit,
      item.level,
      id,
    );
    if (!before || before.title === item.title) return;
    for (const used of await loadRecipeItems(db)) {
      if (!sameName(used.title, before.title)) continue;
      await db.runAsync('UPDATE recipe_items SET title = ? WHERE id = ?', item.title, used.id);
    }
  });
}

/** Also forgets when it was bought. Recipes keep it as something to check by hand. */
export async function deleteStock(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM stock WHERE id = ?', id);
}

const loadRecipeItems = (db: SQLiteDatabase) =>
  db.getAllAsync<Ingredient & { id: number; recipeId: number }>(
    'SELECT id, recipe_id AS recipeId, title, amount FROM recipe_items ORDER BY id',
  );

export async function loadRecipes(db: SQLiteDatabase): Promise<Recipe[]> {
  const rows = await db.getAllAsync<Omit<Recipe, 'items'>>(
    'SELECT id, title, kcal, method FROM recipes ORDER BY title COLLATE NOCASE, id',
  );
  const items = await loadRecipeItems(db);
  return rows.map((row) => ({
    ...row,
    items: items.filter(({ recipeId }) => recipeId === row.id).map(({ title, amount }) => ({ title, amount })),
  }));
}

export async function saveRecipe(db: SQLiteDatabase, { title, kcal, method, items }: RecipeInput, id?: number) {
  await db.withTransactionAsync(async () => {
    let recipeId = id;
    if (recipeId === undefined) {
      const result = await db.runAsync(
        'INSERT INTO recipes (title, kcal, method) VALUES (?, ?, ?)',
        title,
        kcal,
        method,
      );
      recipeId = result.lastInsertRowId;
    } else {
      await db.runAsync('UPDATE recipes SET title = ?, kcal = ?, method = ? WHERE id = ?', title, kcal, method, recipeId);
      await db.runAsync('DELETE FROM recipe_items WHERE recipe_id = ?', recipeId);
    }
    for (const item of items) {
      await db.runAsync(
        'INSERT INTO recipe_items (recipe_id, title, amount) VALUES (?, ?, ?)',
        recipeId,
        item.title,
        item.amount,
      );
    }
  });
}

/** Meals made from it stay, without their recipe. */
export async function deleteRecipe(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
}
