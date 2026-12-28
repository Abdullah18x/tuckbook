import type { MealInput, MealType } from '@/food/food';
import type { DateKey } from '@/tasks/schedule';

export type MealFormState = {
  title: string;
  type: MealType;
  when: 'eaten' | 'planned';
  date: DateKey;
  /** As typed: digits only, or empty. */
  kcal: string;
  recipeId: number | null;
};

export const editMealState = (meal: MealInput): MealFormState => ({
  title: meal.title,
  type: meal.type,
  when: meal.eaten ? 'eaten' : 'planned',
  date: meal.date,
  kcal: meal.kcal === null ? '' : String(meal.kcal),
  recipeId: meal.recipeId,
});

/** Null when the meal has no name yet. A meal on a later day can only be planned. */
export function readMeal(state: MealFormState, today: DateKey): MealInput | null {
  const title = state.title.trim();
  if (!title) return null;
  return {
    title,
    type: state.type,
    date: state.date,
    kcal: state.kcal ? Number(state.kcal) : null,
    eaten: state.when === 'eaten' && state.date <= today,
    recipeId: state.recipeId,
  };
}
