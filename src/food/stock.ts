import type { Grocery, GroceryInput, Meal } from '@/food/food';
import { type DateKey, toDate } from '@/tasks/schedule';

/** Amounts are free text, such as '500 g', so the app cannot subtract from them. */
export const stockLevels = [
  { value: 'in', label: 'In stock' },
  { value: 'low', label: 'Running low' },
  { value: 'out', label: 'Out of stock' },
] as const;

export type StockLevel = (typeof stockLevels)[number]['value'];
export type StockInput = GroceryInput & { level: StockLevel };
export type StockItem = StockInput & {
  id: number;
  /** The days it was bought, oldest first, each day once. */
  boughtOn: DateKey[];
};

/** What undoing a purchase needs. */
export type Bought = {
  grocery: Grocery;
  stockId: number;
  purchaseId: number;
  /** The stock item before, or null if buying this added it. */
  before: Pick<StockItem, 'amount' | 'unit' | 'level'> | null;
  /** The stock item once bought, to notice changes made since. */
  after: GroceryInput;
};

/** Takes out one that was undone. A later purchase of the same item then goes back to what was there before both. */
export function withoutBought(list: Bought[], undone: Bought): Bought[] {
  const rest = list.filter(({ purchaseId }) => purchaseId !== undone.purchaseId);
  const next = rest.find(({ stockId, purchaseId }) => stockId === undone.stockId && purchaseId > undone.purchaseId);
  return rest.map((item) => (item === next ? { ...item, before: undone.before } : item));
}

export type Ingredient = { title: string; amount: string };
export type RecipeInput = {
  title: string;
  kcal: number | null;
  /** How to make it. Can be empty. */
  method: string;
  items: Ingredient[];
};
export type Recipe = RecipeInput & { id: number };

/** 'check' is an ingredient that is not kept in the stock, so only the student knows. */
export type Availability = StockLevel | 'check';

const nameKey = (name: string) => name.trim().toLowerCase();
export const sameName = (a: string, b: string) => nameKey(a) === nameKey(b);
export const findByName = <T extends { title: string }>(items: readonly T[], name: string): T | undefined =>
  items.find((item) => sameName(item.title, name));

export const nextLevel = (level: StockLevel): StockLevel =>
  level === 'in' ? 'low' : level === 'low' ? 'out' : 'in';

export const levelLabel = (level: Availability) =>
  stockLevels.find(({ value }) => value === level)?.label ?? 'Check for it';

export const availability = (item: Ingredient, stock: StockItem[]): Availability =>
  findByName(stock, item.title)?.level ?? 'check';

export type Hint = { level: Availability; text: string };

/** What a recipe still needs, most urgent first. Empty for a recipe without ingredients. */
export function recipeHints({ items }: Pick<Recipe, 'items'>, stock: StockItem[]): Hint[] {
  if (items.length === 0) return [];
  const names = (level: Availability) =>
    items.filter((item) => availability(item, stock) === level).map(({ title }) => title);
  const hints = [
    { level: 'out' as const, start: 'You might need', names: names('out') },
    { level: 'check' as const, start: 'Check for', names: names('check') },
  ].filter((hint) => hint.names.length > 0);
  if (hints.length === 0) return [{ level: 'in', text: 'You have everything' }];
  return hints.map((hint) => ({ level: hint.level, text: `${hint.start} ${hint.names.join(', ')}` }));
}

/** The usual number of days between buys, or null before the second one. */
export function usualGap(boughtOn: DateKey[]): number | null {
  if (boughtOn.length < 2) return null;
  return Math.max(1, Math.round(daysBetween(boughtOn[0], boughtOn[boughtOn.length - 1]) / (boughtOn.length - 1)));
}

// Rounded, because a day is an hour shorter or longer when the clocks change.
const daysBetween = (from: DateKey, to: DateKey) =>
  Math.round((toDate(to).getTime() - toDate(from).getTime()) / (24 * 60 * 60 * 1000));

export type Suggestion = GroceryInput & { id: number; level: StockLevel; reason: string };

const SUGGESTION_LIMIT = 8;

/**
 * Things to buy: what planned meals are short of, what is out or low, then what is usually due by now.
 * Ingredients that are not in the stock are left out, because nobody knows whether they are needed.
 */
export function suggestGroceries(
  data: { stock: StockItem[]; groceries: Grocery[]; meals: Meal[]; recipes: Recipe[] },
  today: DateKey,
): Suggestion[] {
  const planned = data.meals
    .filter((meal) => !meal.eaten && meal.date >= today)
    .flatMap((meal) => data.recipes.find(({ id }) => id === meal.recipeId) ?? []);

  const ranked = data.stock.flatMap(({ id, title, amount, unit, level, boughtOn }) => {
    if (findByName(data.groceries, title)) return [];
    const add = (rank: number, reason: string) => [{ rank, item: { id, title, amount, unit, level, reason } }];
    if (level !== 'in') {
      const recipe = planned.find(({ items }) => findByName(items, title));
      const reason = levelLabel(level);
      return recipe ? add(0, `${reason}, needed for ${recipe.title}`) : add(level === 'out' ? 1 : 2, reason);
    }
    const gap = usualGap(boughtOn);
    if (gap === null || daysBetween(boughtOn[boughtOn.length - 1], today) < gap) return [];
    return add(3, gap === 1 ? 'You usually buy this every day' : `You usually buy this every ${gap} days`);
  });
  return ranked
    .sort((a, b) => a.rank - b.rank)
    .slice(0, SUGGESTION_LIMIT)
    .map(({ item }) => item);
}

export type RecipeFormState = {
  title: string;
  /** As typed: digits only, or empty. */
  kcal: string;
  method: string;
  items: Ingredient[];
  /** An ingredient still being typed. */
  draft: string;
};

/** Adds an ingredient once. */
export function withIngredient(items: Ingredient[], name: string): Ingredient[] {
  const title = name.trim();
  return !title || findByName(items, title) ? items : [...items, { title, amount: '' }];
}

/** Null when the recipe has no name yet. An ingredient still being typed is kept. */
export function readRecipe({ title, kcal, method, items, draft }: RecipeFormState): RecipeInput | null {
  if (!title.trim()) return null;
  return {
    title: title.trim(),
    kcal: kcal ? Number(kcal) : null,
    method: method.trim(),
    items: withIngredient(items, draft).map((item) => ({ title: item.title, amount: item.amount.trim() })),
  };
}
