import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Problem } from '@/components/Form';
import { RoundButton } from '@/components/RoundButton';
import { splitAmount } from '@/food/food';
import { LevelDot } from '@/food/LevelDot';
import { availability, findByName, type Ingredient, levelLabel, type Recipe } from '@/food/stock';
import { useAttempt } from '@/food/useAttempt';
import { usePlanner } from '@/planner/PlannerProvider';

/** Each ingredient with its color, and a way to put the missing ones on the grocery list. */
export function IngredientStatus({ recipe }: { recipe: Recipe }) {
  const { stock, groceries, saveGrocery } = usePlanner();
  const { run, problem } = useAttempt();
  if (recipe.items.length === 0) return <AppText variant="caption">This recipe has no ingredients yet.</AppText>;
  const canAdd = (item: Ingredient) =>
    availability(item, stock) !== 'in' && !findByName(groceries, item.title);
  return (
    <View>
      {recipe.items.some(canAdd) ? <AppText variant="caption">Tap + to put one on your grocery list.</AppText> : null}
      <Problem text={problem} />
      {recipe.items.map((item) => {
        const level = availability(item, stock);
        return (
          <View key={item.title} style={styles.row}>
            <LevelDot level={level} />
            <View style={styles.words}>
              <AppText variant="label" style={styles.name}>
                {[item.title, item.amount].filter(Boolean).join(', ')}
              </AppText>
              <AppText variant="caption">
                {findByName(groceries, item.title) ? `${levelLabel(level)}, on your grocery list` : levelLabel(level)}
              </AppText>
            </View>
            {canAdd(item) ? (
              <RoundButton
                icon="plus"
                label={`Add ${item.title} to groceries`}
                tone="ground"
                onPress={() => run(() => saveGrocery({ title: item.title, ...splitAmount(item.amount) }))}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1 },
  name: { fontSize: 16 },
});
