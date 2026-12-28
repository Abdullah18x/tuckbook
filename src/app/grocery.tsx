import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { FormActions, NameField } from '@/components/Form';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { Grocery } from '@/food/food';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/food'));

export default function GroceryScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { groceries } = usePlanner();
  // Read once: the item leaves the list while this screen is closing after a delete.
  const [item] = useState(() => groceries.find((entry) => String(entry.id) === id));
  return (
    <Screen title="Edit item" left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {item ? <GroceryForm item={item} /> : <AppText>This item is no longer here.</AppText>}
    </Screen>
  );
}

function GroceryForm({ item }: { item: Grocery }) {
  const { saveGrocery, deleteGrocery } = usePlanner();
  const [title, setTitle] = useState(item.title);
  const [amount, setAmount] = useState(item.amount);
  const [unit, setUnit] = useState(item.unit);
  const [submitted, setSubmitted] = useState(false);

  const save = async () => {
    await saveGrocery({ title: title.trim(), amount: amount.trim(), unit: unit.trim() }, item.id);
    goBack();
  };
  return (
    <>
      <NameField
        label="What to buy"
        placeholder="Bread"
        color="pink"
        autoFocus={false}
        value={title}
        onChange={setTitle}
        error={submitted && !title.trim() ? 'Add a name for this item.' : undefined}
      />
      <View style={styles.row}>
        <TextField label="Amount" placeholder="Optional" value={amount} onChange={setAmount} />
        <TextField label="Unit" placeholder="kg, packs…" value={unit} onChange={setUnit} />
      </View>
      <FormActions
        saveLabel="Save item"
        onSave={() => {
          setSubmitted(true);
          return title.trim() ? save() : undefined;
        }}
        deleteLabel="Delete item"
        deleteQuestion="Delete this item?"
        onDelete={async () => {
          await deleteGrocery(item.id);
          goBack();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 12 } });
