import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatChange, splitRange, sumFlow, within } from '@/money/analytics';
import { AxisEnds, ChartCard, Legend } from '@/money/ChartCard';
import { formatMoney } from '@/money/currencies';
import type { Transaction } from '@/money/money';
import { type DateRange, formatRange } from '@/money/range';
import type { DateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { transactions: Transaction[]; range: DateRange; currency: string; today: DateKey };

const TALLEST = 110;

/** Money in beside money out, with the difference. Pressing a pair of bars shows its amounts. */
export function FlowChart({ transactions, range, currency, today }: Props) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  const parts = splitRange(range).map((part) => ({ ...part, ...sumFlow(within(transactions, part)) }));
  const most = Math.max(...parts.map((part) => Math.max(part.in, part.out)));
  const shown = selected === null ? { ...range, ...sumFlow(transactions) } : parts[selected];
  const difference = shown.in - shown.out;
  const height = (amount: number) => (amount > 0 ? Math.max(3, Math.round((amount / most) * TALLEST)) : 0);

  return (
    <ChartCard
      title="In and out"
      value={formatChange(difference, currency)}
      detail={`${
        difference > 0 ? 'More came in than went out' : difference < 0 ? 'More went out than came in' : 'In and out are even'
      }, ${formatRange(shown, today)}`}>
      <Legend
        items={[
          { color: colors.moneyIn, text: `In ${formatMoney(shown.in, currency)}` },
          { color: colors.moneyOut, text: `Out ${formatMoney(shown.out, currency)}` },
        ]}
      />
      {most > 0 ? (
        <View>
          <AppText variant="caption" style={styles.most}>
            {formatMoney(most, currency)}
          </AppText>
          <View style={[styles.plot, { borderColor: colors.line }]}>
            {parts.map((part, index) => (
              <Pressable
                key={part.from}
                accessibilityRole="button"
                accessibilityLabel={`${formatRange(part, today)}, in ${formatMoney(part.in, currency)}, out ${formatMoney(part.out, currency)}`}
                aria-selected={index === selected}
                onPress={() => setSelected(index === selected ? null : index)}
                style={[styles.part, { opacity: selected === null || index === selected ? 1 : 0.35 }]}>
                <View style={[styles.bar, { height: height(part.in), backgroundColor: colors.moneyIn }]} />
                <View style={[styles.bar, { height: height(part.out), backgroundColor: colors.moneyOut }]} />
              </Pressable>
            ))}
          </View>
          <AxisEnds range={range} today={today} />
        </View>
      ) : (
        <AppText variant="caption">No money in or out on these dates.</AppText>
      )}
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  most: { fontSize: 12, textAlign: 'right' },
  plot: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1 },
  part: { flex: 1, height: TALLEST + 6, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1, paddingHorizontal: 2 },
  bar: { flex: 1, maxWidth: 16, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
});
