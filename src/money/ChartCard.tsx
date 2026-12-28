import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { type DateRange, formatRange } from '@/money/range';
import type { DateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { title: string; value: string; detail: string; children: ReactNode };

/** A graph led by the number that matters most. */
export function ChartCard({ title, value, detail, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View>
        <AppText variant="label" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
        <AppText variant="caption">{detail}</AppText>
      </View>
      {children}
    </View>
  );
}

/** Names what each color stands for, with its amount. */
export function Legend({ items }: { items: readonly { color: string; text: string }[] }) {
  return (
    <View style={styles.legend}>
      {items.map(({ color, text }, index) => (
        <View key={index} style={styles.item}>
          <View style={[styles.key, { backgroundColor: color }]} />
          <AppText variant="label" style={styles.text}>
            {text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** The first and last day, under a graph. */
export function AxisEnds({ range, today }: { range: DateRange; today: DateKey }) {
  const label = (day: DateKey) => formatRange({ from: day, to: day }, today);
  return (
    <View style={styles.ends}>
      <AppText variant="caption" style={styles.end}>
        {label(range.from)}
      </AppText>
      <AppText variant="caption" style={styles.end}>
        {label(range.to)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 18, gap: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 },
  item: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7 },
  key: { width: 10, height: 10, borderRadius: 5 },
  text: { flexShrink: 1 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 5 },
  end: { fontSize: 12 },
});
