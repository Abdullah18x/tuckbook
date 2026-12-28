import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { RecipeForm } from '@/food/RecipeForm';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/food'));

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { recipes, stock, saveRecipe, deleteRecipe } = usePlanner();
  // Read once: the recipe leaves the list while this screen is closing after a delete.
  const [recipe] = useState(() => recipes.find((item) => String(item.id) === id));
  return (
    <Screen
      title={id === undefined ? 'Add recipe' : 'Edit recipe'}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {id !== undefined && !recipe ? (
        <AppText>This recipe is no longer here.</AppText>
      ) : (
        <RecipeForm
          initial={{
            title: recipe?.title ?? '',
            kcal: recipe?.kcal?.toString() ?? '',
            method: recipe?.method ?? '',
            items: recipe?.items ?? [],
            draft: '',
          }}
          editing={recipe !== undefined}
          stock={stock}
          onSave={async (input) => {
            await saveRecipe(input, recipe?.id);
            goBack();
          }}
          onDelete={
            recipe
              ? async () => {
                  await deleteRecipe(recipe.id);
                  goBack();
                }
              : undefined
          }
        />
      )}
    </Screen>
  );
}
