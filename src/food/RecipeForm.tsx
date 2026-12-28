import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormActions, NameField, Section } from '@/components/Form';
import { RoundButton } from '@/components/RoundButton';
import { TextField } from '@/components/TextField';
import { LevelDot } from '@/food/LevelDot';
import {
  availability,
  findByName,
  levelLabel,
  readRecipe,
  type RecipeFormState,
  type RecipeInput,
  type StockItem,
  withIngredient,
} from '@/food/stock';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline } from '@/theme/tokens';

const PICK_LIMIT = 8;

type Props = {
  initial: RecipeFormState;
  editing: boolean;
  stock: StockItem[];
  onSave: (recipe: RecipeInput) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function RecipeForm({ initial, editing, stock, onSave, onDelete }: Props) {
  const { colors } = useTheme();
  const [state, setState] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  // Phones grow the box by themselves, but browsers need its height set.
  const [methodHeight, setMethodHeight] = useState(0);
  const change = (next: Partial<RecipeFormState>) => setState((current) => ({ ...current, ...next }));
  const add = (name: string) =>
    setState((current) => ({ ...current, items: withIngredient(current.items, name), draft: '' }));
  const { items, draft } = state;
  const recipe = readRecipe(state);
  const picks = stock
    .filter(({ title }) => !findByName(items, title) && title.toLowerCase().includes(draft.trim().toLowerCase()))
    .slice(0, PICK_LIMIT);

  return (
    <>
      <NameField
        label="What do you make?"
        placeholder="Tomato pasta"
        color="pink"
        autoFocus={!editing}
        value={state.title}
        onChange={(title) => change({ title })}
        error={submitted && !recipe ? 'Add a name for this recipe.' : undefined}
      />
      <Section title="Ingredients">
        {items.length > 0 ? (
          <View style={[styles.items, { backgroundColor: colors.card }]}>
            {items.map((item) => (
              <View key={item.title} style={styles.row}>
                <LevelDot level={availability(item, stock)} />
                <View style={styles.words}>
                  <AppText variant="label" style={styles.name}>
                    {item.title}
                  </AppText>
                  <AppText variant="caption">{levelLabel(availability(item, stock))}</AppText>
                </View>
                <TextInput
                  accessibilityLabel={`Amount of ${item.title}, optional`}
                  maxLength={20}
                  onChangeText={(amount) =>
                    change({ items: items.map((other) => (other === item ? { ...item, amount } : other)) })
                  }
                  placeholder="Amount"
                  placeholderTextColor={colors.grey}
                  style={[noOutline, styles.amount, { color: colors.ink, backgroundColor: colors.ground }]}
                  value={item.amount}
                />
                <RoundButton
                  icon="close"
                  label={`Remove ${item.title}`}
                  tone="ground"
                  onPress={() => change({ items: items.filter((other) => other !== item) })}
                />
              </View>
            ))}
          </View>
        ) : null}
        <View style={[styles.add, { backgroundColor: colors.card }]}>
          <TextInput
            accessibilityLabel="Add an ingredient"
            maxLength={60}
            onChangeText={(text) => change({ draft: text })}
            onSubmitEditing={() => add(draft)}
            placeholder="Add an ingredient"
            placeholderTextColor={colors.grey}
            returnKeyType="done"
            submitBehavior="submit"
            style={[noOutline, styles.input, { color: colors.ink }]}
            value={draft}
          />
          <RoundButton icon="plus" label="Add ingredient" filled disabled={!draft.trim()} onPress={() => add(draft)} />
        </View>
        {picks.length > 0 ? (
          <>
            <AppText variant="caption">From your stock</AppText>
            <View style={styles.picks}>
              {picks.map(({ id, title }) => (
                <Button key={id} label={title} name={`Use ${title}`} kind="plain" onPress={() => add(title)} />
              ))}
            </View>
          </>
        ) : null}
        <AppText variant="caption">Anything not in your stock shows yellow, so you remember to check for it.</AppText>
      </Section>
      <View style={styles.pair}>
        <TextField
          label="Calories"
          placeholder="Optional"
          digits={5}
          value={state.kcal}
          onChange={(kcal) => change({ kcal })}
        />
      </View>
      <Section title="How to make it">
        <TextInput
          accessibilityLabel="How to make it, optional"
          maxLength={4000}
          multiline
          onChangeText={(method) => change({ method })}
          onContentSizeChange={({ nativeEvent }) => setMethodHeight(nativeEvent.contentSize.height)}
          placeholder="Optional"
          placeholderTextColor={colors.grey}
          style={[
            noOutline,
            styles.method,
            { color: colors.ink, backgroundColor: colors.card, minHeight: Math.max(96, methodHeight) },
          ]}
          value={state.method}
        />
      </Section>
      <FormActions
        saveLabel="Save recipe"
        onSave={() => {
          setSubmitted(true);
          return recipe ? onSave(recipe) : undefined;
        }}
        deleteLabel="Delete recipe"
        deleteQuestion="Delete this recipe? Meals you made from it stay."
        onDelete={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  items: { borderRadius: 22, paddingLeft: 16, paddingRight: 10, paddingVertical: 6 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flex: 1 },
  name: { fontSize: 16 },
  amount: { width: 84, minHeight: 44, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 0, fontFamily: fonts.regular, fontSize: 15 },
  add: { minHeight: 58, borderRadius: 29, paddingLeft: 20, paddingRight: 5, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 46, padding: 0, fontFamily: fonts.regular, fontSize: 16 },
  picks: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pair: { flexDirection: 'row' },
  method: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' },
});
