import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { FormActions, NameField, Section } from '@/components/Form';
import { TextField } from '@/components/TextField';
import { formatKcal, hadBefore, type Meal, type MealInput, mealTypes } from '@/food/food';
import { type MealFormState, readMeal } from '@/food/formState';
import { IngredientStatus } from '@/food/IngredientStatus';
import { RecipeCard } from '@/food/RecipeList';
import { findByName, type Recipe } from '@/food/stock';
import type { DateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

const whenOptions = [
  { value: 'eaten', label: 'I ate this' },
  { value: 'planned', label: 'Plan for later' },
] as const;

const RECIPE_LIMIT = 5;

type Props = {
  initial: MealFormState;
  editing: boolean;
  /** Everything saved so far, for quick picks. */
  meals: Meal[];
  recipes: Recipe[];
  today: DateKey;
  onSave: (meal: MealInput) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function MealForm({ initial, editing, meals, recipes, today, onSave, onDelete }: Props) {
  const { colors } = useTheme();
  const [state, setState] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const change = (next: Partial<MealFormState>) => setState((current) => ({ ...current, ...next }));
  const meal = readMeal(state, today);
  const chosen = recipes.find(({ id }) => id === state.recipeId);
  // Recipes have their own list, so they are left out here.
  const past = editing
    ? []
    : hadBefore(
        meals.filter(({ title }) => !findByName(recipes, title)),
        state.title,
      );
  const search = state.title.trim().toLowerCase();
  const matches = recipes.filter(({ title }) => title.toLowerCase().includes(search));

  return (
    <>
      <NameField
        label="What is it?"
        placeholder="Tomato pasta"
        color="pink"
        autoFocus={!editing}
        value={state.title}
        onChange={(title) => change({ title })}
        error={submitted && !meal ? 'Add a name for this meal.' : undefined}
      />
      {chosen ? (
        <View style={[styles.recipe, { backgroundColor: colors.card }]}>
          <AppText variant="heading" accessibilityRole="header">
            Ingredients for {chosen.title}
          </AppText>
          <IngredientStatus recipe={chosen} />
          <Button
            label="Use another recipe"
            kind="plain"
            tone="ground"
            onPress={() => change({ recipeId: null, title: '', kcal: '' })}
          />
        </View>
      ) : matches.length > 0 ? (
        <Section title="Your recipes">
          {matches.slice(0, RECIPE_LIMIT).map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              name={`Use ${recipe.title}`}
              onPress={() =>
                change({
                  recipeId: recipe.id,
                  title: recipe.title,
                  kcal: recipe.kcal === null ? state.kcal : String(recipe.kcal),
                })
              }
            />
          ))}
          {matches.length > RECIPE_LIMIT ? (
            <AppText variant="caption">Type a name above to find your other recipes.</AppText>
          ) : null}
        </Section>
      ) : null}
      <Section title="Meal">
        <ChoiceChips
          label="Meal"
          color="pink"
          options={mealTypes}
          value={state.type}
          onChange={(type) => change({ type })}
        />
      </Section>
      <Section title="Eaten or planned">
        {state.date > today ? (
          <AppText variant="caption">This day is still to come, so it’s saved as a plan.</AppText>
        ) : (
          <ChoiceChips
            label="Eaten or planned"
            color="pink"
            options={whenOptions}
            value={state.when}
            onChange={(when) => change({ when })}
          />
        )}
      </Section>
      <View style={styles.pair}>
        <DateField label="Day" value={state.date} today={today} onChange={(date) => change({ date })} />
        <TextField
          label="Calories"
          placeholder="Optional"
          digits={5}
          value={state.kcal}
          onChange={(kcal) => change({ kcal })}
        />
      </View>
      {past.length > 0 ? (
        <View style={[styles.past, { backgroundColor: colors.card }]}>
          <AppText variant="heading" accessibilityRole="header">
            You’ve had before
          </AppText>
          {past.map(({ id, title, kcal }) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={kcal === null ? `Use ${title}` : `Use ${title}, ${formatKcal(kcal)}`}
              onPress={() => change({ title, kcal: kcal === null ? '' : String(kcal) })}
              style={({ pressed }) => [styles.pick, { opacity: pressed ? 0.6 : 1 }]}>
              <AppText variant="label" style={styles.name}>
                {title}
              </AppText>
              {kcal === null ? null : <AppText variant="caption">{formatKcal(kcal)}</AppText>}
            </Pressable>
          ))}
        </View>
      ) : null}
      <FormActions
        saveLabel="Save meal"
        onSave={() => {
          setSubmitted(true);
          return meal ? onSave(meal) : undefined;
        }}
        deleteLabel="Delete meal"
        deleteQuestion="Delete this meal?"
        onDelete={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
  recipe: { borderRadius: 22, padding: 16, gap: 8 },
  past: { borderRadius: 22, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  pick: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontSize: 16 },
});
