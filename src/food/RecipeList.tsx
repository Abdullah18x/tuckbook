import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { HeroCard } from '@/components/HeroCard';
import { formatKcal } from '@/food/food';
import { RecipeHints } from '@/food/RecipeHints';
import { type Recipe, recipeHints } from '@/food/stock';
import { PressScale } from '@/motion/PressScale';
import { usePlanner } from '@/planner/PlannerProvider';
import { useTheme } from '@/theme/ThemeProvider';

export function RecipeList() {
  const { recipes } = usePlanner();
  if (recipes.length === 0) {
    return <HeroCard color="pink" title="No recipes yet" body="Add one with the plus button, then use it when you plan a meal." />;
  }
  return recipes.map((recipe) => (
    <RecipeCard
      key={recipe.id}
      recipe={recipe}
      name={`Edit ${recipe.title}`}
      onPress={() => router.push({ pathname: '/recipe', params: { id: String(recipe.id) } })}
    />
  ));
}

type CardProps = { recipe: Recipe; name: string; onPress: () => void };

/** A recipe, and whether its ingredients are there. */
export function RecipeCard({ recipe, name, onPress }: CardProps) {
  const { colors } = useTheme();
  const { stock } = usePlanner();
  const { title, kcal, items } = recipe;
  const hints = recipeHints(recipe, stock);
  const count = `${items.length} ${items.length === 1 ? 'ingredient' : 'ingredients'}`;
  const detail = [count, kcal === null ? null : formatKcal(kcal)].filter(Boolean).join(', ');
  return (
    <PressScale
      to={0.98}
      accessibilityRole="button"
      accessibilityLabel={[name, detail, ...hints.map(({ text }) => text)].join(', ')}
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card }]}>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption">{detail}</AppText>
      <RecipeHints hints={hints} />
    </PressScale>
  );
}

const styles = StyleSheet.create({ card: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14, gap: 2 } });
