import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { formatAmount, type GroceryInput } from '@/food/food';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline } from '@/theme/tokens';

type TableProps = {
  title?: string;
  /** Names the last column. */
  last: string;
  children: ReactNode;
};

/** A grid with item, amount and unit columns, and one more for a button. */
export function ItemTable({ title, last, children }: TableProps) {
  const { colors } = useTheme();
  const line = { borderColor: colors.line };
  return (
    <View style={styles.section}>
      {title ? (
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      <View style={[styles.table, line, { backgroundColor: colors.card }]}>
        <View style={[styles.head, { backgroundColor: colors.accentSoft }]}>
          {['Item', 'Amount', 'Unit', last].map((name, index) => (
            <View key={name} style={[styles.cell, columns[index], index > 0 ? styles.divided : null, line]}>
              <AppText variant="label" style={styles.headText}>
                {name}
              </AppText>
            </View>
          ))}
        </View>
        {children}
      </View>
    </View>
  );
}

type AddProps = {
  /** Says whether it worked. The words stay in the boxes when it did not. */
  onAdd: (item: GroceryInput) => Promise<boolean>;
};

const empty: GroceryInput = { title: '', amount: '', unit: '' };

/** The first row, for typing a new item. */
export function AddRow({ onAdd }: AddProps) {
  const { colors } = useTheme();
  const [item, setItem] = useState(empty);
  const [busy, setBusy] = useState(false);
  const first = useRef<ComponentRef<typeof TextInput>>(null);
  const line = { borderColor: colors.line };

  const add = async () => {
    const title = item.title.trim();
    if (busy || !title) return;
    setBusy(true);
    if (await onAdd({ title, amount: item.amount.trim(), unit: item.unit.trim() })) {
      setItem(empty);
      // Ready for the next one.
      first.current?.focus();
    }
    setBusy(false);
  };
  const input = {
    onSubmitEditing: add,
    placeholderTextColor: colors.grey,
    returnKeyType: 'done' as const,
    submitBehavior: 'submit' as const,
    style: [noOutline, styles.input, { color: colors.ink }],
  };

  return (
    <View style={[styles.row, line]}>
      <View style={[styles.name, line]}>
        <TextInput
          {...input}
          ref={first}
          accessibilityLabel="Item"
          maxLength={60}
          onChangeText={(title) => setItem({ ...item, title })}
          placeholder="Add item"
          value={item.title}
        />
      </View>
      <View style={[styles.amount, styles.divided, line]}>
        <TextInput
          {...input}
          accessibilityLabel="Amount, optional"
          keyboardType="decimal-pad"
          maxLength={20}
          onChangeText={(amount) => setItem({ ...item, amount })}
          placeholder="2"
          value={item.amount}
        />
      </View>
      <View style={[styles.unit, styles.divided, line]}>
        <TextInput
          {...input}
          accessibilityLabel="Unit, optional"
          autoCapitalize="none"
          maxLength={20}
          onChangeText={(unit) => setItem({ ...item, unit })}
          placeholder="kg"
          value={item.unit}
        />
      </View>
      <View style={[styles.last, styles.divided, line]}>
        <RoundButton icon="plus" label="Add item" filled disabled={!item.title.trim()} onPress={add} />
      </View>
    </View>
  );
}

type RowProps = {
  item: GroceryInput;
  onOpen: () => void;
  /** Crossed out. */
  done?: boolean;
  /** Goes in the last column. */
  children: ReactNode;
};

export function ItemRow({ item, onOpen, done = false, children }: RowProps) {
  const { colors } = useTheme();
  const line = { borderColor: colors.line };
  const color = done ? colors.grey : colors.ink;
  return (
    <View style={[styles.row, line]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[`Edit ${item.title}`, formatAmount(item)].filter(Boolean).join(', ')}
        onPress={onOpen}
        style={({ pressed }) => [styles.open, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={[styles.cell, styles.name]}>
          <AppText variant="label" color={color} style={done ? styles.done : null}>
            {item.title}
          </AppText>
        </View>
        <View style={[styles.cell, styles.amount, styles.divided, line]}>
          <AppText color={color}>{item.amount}</AppText>
        </View>
        <View style={[styles.cell, styles.unit, styles.divided, line]}>
          <AppText color={color}>{item.unit}</AppText>
        </View>
      </Pressable>
      <View style={[styles.last, styles.divided, line]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  table: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  head: { minHeight: 38, flexDirection: 'row' },
  headText: { fontSize: 13 },
  row: { minHeight: 56, flexDirection: 'row', borderTopWidth: 1 },
  open: { flex: 1, flexDirection: 'row' },
  cell: { justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 8 },
  divided: { borderLeftWidth: 1 },
  name: { flex: 1, minWidth: 0 },
  amount: { width: 66 },
  unit: { width: 72 },
  last: { width: 66, alignItems: 'center', justifyContent: 'center' },
  lastHead: { width: 66 },
  input: { flex: 1, width: '100%', minHeight: 56, paddingHorizontal: 8, paddingVertical: 0, fontFamily: fonts.regular, fontSize: 15 },
  done: { textDecorationLine: 'line-through' },
});

const columns = [styles.name, styles.amount, styles.unit, styles.lastHead];
