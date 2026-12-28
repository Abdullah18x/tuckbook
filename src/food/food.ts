import type { DateKey } from '@/tasks/schedule';

/** In the order they are eaten, with snacks last because they can be at any time. */
export const mealTypes = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
] as const;

export type MealType = (typeof mealTypes)[number]['value'];

export type MealInput = {
  type: MealType;
  title: string;
  /** Calories, or null when the student left them out. */
  kcal: number | null;
  date: DateKey;
  /** False for a meal that is only planned. */
  eaten: boolean;
  /** The recipe it is made from, if any. */
  recipeId: number | null;
};
export type Meal = MealInput & { id: number };

/** `unit` is whatever the student calls it, such as 'kg' or 'packs'. It and `amount` can be empty. */
export type GroceryInput = { title: string; amount: string; unit: string };
export type Grocery = GroceryInput & { id: number };

export const isMealType = (value: unknown): value is MealType => mealTypes.some((type) => type.value === value);
export const mealLabel = (type: MealType) => mealTypes.find(({ value }) => value === type)?.label ?? 'Meal';
export const formatAmount = ({ amount, unit }: Pick<GroceryInput, 'amount' | 'unit'>) => `${amount} ${unit}`.trim();

/** Recipes keep an amount as one piece of text. This splits '500 g' into 500 and g, as step 14 in migrations.ts does. */
export function splitAmount(text: string): Pick<GroceryInput, 'amount' | 'unit'> {
  const [, amount, unit] = text.trim().match(/^(\d\S*)\s+(.+)$/) ?? [null, text.trim(), ''];
  return { amount, unit };
}

export const formatKcal = (kcal: number) => `${kcal.toLocaleString()} kcal`;

export const mealsOn = (meals: Meal[], date: DateKey) => meals.filter((meal) => meal.date === date);

/** Calories eaten so far, or null when no eaten meal has any. */
export function eatenKcal(meals: Meal[]): number | null {
  const known = meals.flatMap(({ eaten, kcal }) => (eaten && kcal !== null ? [kcal] : []));
  return known.length > 0 ? known.reduce((sum, kcal) => sum + kcal, 0) : null;
}

/** The main meal closest to this time of day. */
export const mealAt = (now: Date): MealType =>
  now.getHours() < 11 ? 'breakfast' : now.getHours() < 16 ? 'lunch' : 'dinner';

/** The planned meal to show first today: the next one coming up, or else one that was missed. */
export function nextMeal(todaysMeals: Meal[], now: Date): Meal | null {
  const order = mealTypes.map(({ value }) => value);
  const from = order.indexOf(mealAt(now));
  const planned = todaysMeals
    .filter((meal) => !meal.eaten)
    .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return planned.find((meal) => order.indexOf(meal.type) >= from) ?? planned[0] ?? null;
}

const HAD_BEFORE_LIMIT = 5;

/** Earlier meals that match what is being typed, latest first, each name once. */
export function hadBefore(meals: Meal[], typed: string): Meal[] {
  const search = typed.trim().toLowerCase();
  const latest = new Map<string, Meal>();
  for (const meal of [...meals].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)) {
    const name = meal.title.toLowerCase();
    if (!latest.has(name) && name.includes(search) && name !== search) latest.set(name, meal);
  }
  return [...latest.values()].slice(0, HAD_BEFORE_LIMIT);
}
