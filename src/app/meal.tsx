import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { isMealType, mealAt, type MealInput } from '@/food/food';
import { editMealState, type MealFormState } from '@/food/formState';
import { MealForm } from '@/food/MealForm';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/food'));

export default function MealScreen() {
  const { id, date, type } = useLocalSearchParams<{ id?: string; date?: string; type?: string }>();
  const { meals, recipes, now, today, saveMeal, deleteMeal } = usePlanner();
  // Read once: the meal leaves the list while this screen is closing after a delete.
  const [meal] = useState(() => meals.find((item) => String(item.id) === id));
  const [initial] = useState((): MealFormState =>
    meal
      ? editMealState(meal)
      : {
          title: '',
          type: isMealType(type) ? type : mealAt(now),
          when: 'eaten',
          date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today,
          kcal: '',
          recipeId: null,
        },
  );

  return (
    <Screen
      title={id === undefined ? 'Add meal' : 'Edit meal'}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {id !== undefined && !meal ? (
        <AppText>This meal is no longer here.</AppText>
      ) : (
        <MealForm
          initial={initial}
          editing={meal !== undefined}
          meals={meals}
          recipes={recipes}
          today={today}
          onSave={async (input: MealInput) => {
            await saveMeal(input, meal?.id);
            goBack();
          }}
          onDelete={
            meal
              ? async () => {
                  await deleteMeal(meal.id);
                  goBack();
                }
              : undefined
          }
        />
      )}
    </Screen>
  );
}
