import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Problem } from '@/components/Form';
import { HeroCard } from '@/components/HeroCard';
import { RoundButton } from '@/components/RoundButton';
import { TickBox } from '@/components/TickBox';
import { AddRow, ItemRow, ItemTable } from '@/food/ItemTable';
import { LevelDot } from '@/food/LevelDot';
import { type Bought, suggestGroceries, withoutBought } from '@/food/stock';
import { useAttempt } from '@/food/useAttempt';
import { Glide } from '@/motion/Glide';
import { usePlanner } from '@/planner/PlannerProvider';
import { useTheme } from '@/theme/ThemeProvider';

const openItem = (id: number) => router.push({ pathname: '/grocery', params: { id: String(id) } });
const openStock = (id: number) => router.push({ pathname: '/stock-item', params: { id: String(id) } });

export function GroceryList() {
  const { colors } = useTheme();
  const { groceries, meals, recipes, stock, today, saveGrocery, buyGrocery, undoBuy } = usePlanner();
  const { run, problem } = useAttempt();
  /** Ticked since this list was opened, so a wrong tick can be undone. */
  const [justBought, setJustBought] = useState<Bought[]>([]);
  const suggestions = suggestGroceries({ groceries, meals, recipes, stock }, today);

  const buy = (id: number) =>
    run(async () => {
      const bought = await buyGrocery(id);
      if (bought) setJustBought((current) => [...current, bought]);
    });
  const undo = (bought: Bought) =>
    run(async () => {
      await undoBuy(bought);
      setJustBought((current) => withoutBought(current, bought));
    });

  return (
    <>
      <Problem text={problem} />
      <ItemTable last="Bought">
        <AddRow onAdd={(item) => run(() => saveGrocery(item))} />
        {groceries.map((item) => (
          <Glide key={item.id}>
            <ItemRow item={item} onOpen={() => openItem(item.id)}>
              <TickBox label={item.title} done={false} onToggle={() => buy(item.id)} />
            </ItemRow>
          </Glide>
        ))}
      </ItemTable>
      {groceries.length === 0 && justBought.length === 0 ? (
        <HeroCard color="pink" title="Nothing to buy" body="Add what you need. Once you tick it off, it moves to your stock." />
      ) : null}
      {suggestions.length > 0 ? (
        <View style={[styles.items, { backgroundColor: colors.card }]}>
          <AppText variant="heading" accessibilityRole="header">
            You might need
          </AppText>
          {suggestions.map(({ id, title, amount, unit, level, reason }) => (
            <View key={id} style={styles.suggestion}>
              <LevelDot level={level} />
              <View style={styles.words}>
                <AppText variant="label" style={styles.name}>
                  {title}
                </AppText>
                <AppText variant="caption">{reason}</AppText>
              </View>
              <RoundButton
                icon="plus"
                label={`Add ${title} to groceries`}
                tone="ground"
                onPress={() => run(() => saveGrocery({ title, amount, unit }))}
              />
            </View>
          ))}
        </View>
      ) : null}
      {justBought.length > 0 ? (
        <>
          <ItemTable title="Moved to your stock" last="Bought">
            {justBought.map((bought) => (
              <Glide key={bought.purchaseId}>
                <ItemRow item={bought.grocery} done onOpen={() => openStock(bought.stockId)}>
                  <TickBox label={bought.grocery.title} done onToggle={() => undo(bought)} />
                </ItemRow>
              </Glide>
            ))}
          </ItemTable>
          <AppText variant="caption">Ticked something by mistake? Tap the tick to put it back.</AppText>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  items: { borderRadius: 22, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  suggestion: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  words: { flex: 1 },
  name: { fontSize: 16 },
});
