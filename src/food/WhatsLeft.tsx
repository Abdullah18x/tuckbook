import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Problem } from '@/components/Form';
import { LevelButton } from '@/food/LevelButton';
import { findByName, type Recipe } from '@/food/stock';
import { useAttempt } from '@/food/useAttempt';
import { usePlanner } from '@/planner/PlannerProvider';
import { useTheme } from '@/theme/ThemeProvider';

/** Asked after eating something made from a recipe, so the stock stays right. */
export function WhatsLeft({ recipe, onDone }: { recipe: Recipe; onDone: () => void }) {
  const { colors } = useTheme();
  const { stock, saveStock } = usePlanner();
  const { run, problem } = useAttempt();
  const used = recipe.items.flatMap(({ title }) => findByName(stock, title) ?? []);
  if (used.length === 0) return null;
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <AppText variant="heading" accessibilityRole="header">
        Did you use anything up?
      </AppText>
      <AppText variant="caption">Tap a level if {recipe.title} left you low or out.</AppText>
      <Problem text={problem} />
      {used.map((item) => (
        <View key={item.id} style={styles.row}>
          <AppText variant="label" style={styles.name}>
            {item.title}
          </AppText>
          <LevelButton
            title={item.title}
            level={item.level}
            onChange={(level) => run(() => saveStock({ ...item, level }, item.id))}
          />
        </View>
      ))}
      <Button label="Done" kind="plain" tone="ground" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16, gap: 8 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontSize: 16 },
});
