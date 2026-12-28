import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import {
  type DateKey,
  dayNames,
  daysInMonth,
  formatFullDay,
  monthStart,
  toDate,
} from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import type { Pastel } from '@/theme/tokens';

type Props = {
  selected: readonly DateKey[];
  today: DateKey;
  /** Opens on this day's month. */
  startAt: DateKey;
  onPick: (day: DateKey) => void;
  color?: Pastel;
};

export function MonthCalendar({ selected, today, startAt, onPick, color = 'lavender' }: Props) {
  const { colors } = useTheme();
  const [month, setMonth] = useState(() => monthStart(startAt));
  const days = daysInMonth(month);
  const blanks = (toDate(month).getDay() + 6) % 7;
  return (
    <View style={styles.calendar}>
      <View style={styles.header}>
        <RoundButton icon="back" label="Previous month" tone="ground" onPress={() => setMonth(monthStart(month, -1))} />
        <AppText variant="heading" style={styles.month}>
          {toDate(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </AppText>
        <RoundButton icon="next" label="Next month" tone="ground" onPress={() => setMonth(monthStart(month, 1))} />
      </View>
      <View style={styles.grid}>
        {dayNames.map((name) => (
          <View key={name} style={styles.name}>
            <AppText variant="caption" maxFontSizeMultiplier={1.2} accessibilityLabel={name}>
              {name.slice(0, 2)}
            </AppText>
          </View>
        ))}
        {Array.from({ length: blanks }, (_, index) => (
          <View key={`blank-${index}`} style={styles.cell} />
        ))}
        {days.map((day) => {
          const on = selected.includes(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${formatFullDay(day)}${day === today ? ', today' : ''}`}
              aria-selected={on}
              onPress={() => onPick(day)}
              style={styles.cell}>
              <View
                style={[
                  styles.dot,
                  on ? { backgroundColor: colors[color] } : null,
                  day === today && !on ? { borderWidth: 1.5, borderColor: colors.grey } : null,
                ]}>
                <AppText variant="label" maxFontSizeMultiplier={1.2} color={on ? colors.onPastel : colors.ink}>
                  {toDate(day).getDate()}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  name: { width: `${100 / 7}%`, height: 24, alignItems: 'center' },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
