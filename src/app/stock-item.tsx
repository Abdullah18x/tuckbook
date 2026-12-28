import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { FormActions, NameField, Section } from '@/components/Form';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { findByName, type StockItem, stockLevels } from '@/food/stock';
import { usePlanner } from '@/planner/PlannerProvider';
import { formatDay } from '@/tasks/schedule';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/food'));

export default function StockItemScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { stock } = usePlanner();
  // Read once: the item leaves the list while this screen is closing after a delete.
  const [item] = useState(() => stock.find((entry) => String(entry.id) === id));
  return (
    <Screen title="Edit stock" left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {item ? <StockForm item={item} /> : <AppText>This item is no longer here.</AppText>}
    </Screen>
  );
}

function StockForm({ item }: { item: StockItem }) {
  const { stock, saveStock, deleteStock } = usePlanner();
  const [title, setTitle] = useState(item.title);
  const [amount, setAmount] = useState(item.amount);
  const [unit, setUnit] = useState(item.unit);
  const [level, setLevel] = useState(item.level);
  const [submitted, setSubmitted] = useState(false);
  const { boughtOn } = item;

  const same = findByName(
    stock.filter(({ id }) => id !== item.id),
    title,
  );
  const mistake = !title.trim() ? 'Add a name for this item.' : same ? `${same.title} is already in your stock.` : undefined;
  const save = async () => {
    await saveStock({ title: title.trim(), amount: amount.trim(), unit: unit.trim(), level }, item.id);
    goBack();
  };
  return (
    <>
      <NameField
        label="What is it?"
        placeholder="Rice"
        color="pink"
        autoFocus={false}
        value={title}
        onChange={setTitle}
        error={submitted ? mistake : undefined}
      />
      <Section title="How much is left?">
        <ChoiceChips label="How much is left?" color="pink" options={stockLevels} value={level} onChange={setLevel} />
      </Section>
      <View style={styles.row}>
        <TextField label="Amount" placeholder="Optional" value={amount} onChange={setAmount} />
        <TextField label="Unit" placeholder="kg, packs…" value={unit} onChange={setUnit} />
      </View>
      {boughtOn.length > 0 ? (
        <AppText variant="caption">Last bought {formatDay(boughtOn[boughtOn.length - 1])}.</AppText>
      ) : null}
      <FormActions
        saveLabel="Save item"
        onSave={() => {
          setSubmitted(true);
          return mistake ? undefined : save();
        }}
        deleteLabel="Delete item"
        deleteQuestion="Delete this item, and when you bought it?"
        onDelete={async () => {
          await deleteStock(item.id);
          goBack();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 12 } });
