import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ChoiceChips } from '@/components/ChoiceChips';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { eatenKcal, formatKcal, mealsOn } from '@/food/food';
import { GroceryList } from '@/food/GroceryList';
import { MealDay } from '@/food/MealDay';
import { RecipeList } from '@/food/RecipeList';
import { StockList } from '@/food/StockList';
import { Glide } from '@/motion/Glide';
import { usePlanner } from '@/planner/PlannerProvider';
import type { DateKey } from '@/tasks/schedule';

const sections = [
  { value: 'meals', label: 'Meals' },
  { value: 'recipes', label: 'Recipes' },
  { value: 'stock', label: 'Stock' },
  { value: 'groceries', label: 'Groceries' },
] as const;
type FoodSection = (typeof sections)[number]['value'];

export default function FoodScreen() {
  const { meals, groceries, stock, today } = usePlanner();
  const [section, setSection] = useState<FoodSection>('meals');
  /** Null follows today, also after midnight. */
  const [picked, setPicked] = useState<DateKey | null>(null);
  const day = picked ?? today;
  const kcal = eatenKcal(mealsOn(meals, today));
  const low = stock.filter((item) => item.level === 'low').length;
  const out = stock.filter((item) => item.level === 'out').length;

  const subtitles: Record<FoodSection, string | null> = {
    meals: kcal === null ? null : `${formatKcal(kcal)} so far today`,
    recipes: null,
    stock: [low > 0 ? `${low} running low` : null, out > 0 ? `${out} out of stock` : null].filter(Boolean).join(', '),
    groceries: groceries.length > 0 ? `${groceries.length} left to buy` : null,
  };

  return (
    <Screen
      hasTabBar
      title="Food"
      subtitle={subtitles[section] || undefined}
      right={
        section === 'meals' ? (
          <RoundButton
            icon="plus"
            label="Add meal"
            filled
            onPress={() => router.push({ pathname: '/meal', params: { date: day } })}
          />
        ) : section === 'recipes' ? (
          <RoundButton icon="plus" label="Add recipe" filled onPress={() => router.push('/recipe')} />
        ) : undefined
      }>
      <ChoiceChips compact label="Food sections" color="pink" options={sections} value={section} onChange={setSection} />
      <Glide key={section} style={styles.section}>
        {section === 'meals' ? (
          <MealDay day={day} onDay={(next) => setPicked(next === today ? null : next)} />
        ) : null}
        {section === 'recipes' ? <RecipeList /> : null}
        {section === 'stock' ? <StockList /> : null}
        {section === 'groceries' ? <GroceryList /> : null}
      </Glide>
    </Screen>
  );
}

const styles = StyleSheet.create({ section: { gap: 16 } });
