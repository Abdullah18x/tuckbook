import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { addDays, type DateKey, dayNames, toDate, weekStart } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { value: DateKey; today: DateKey; onChange: (day: DateKey) => void };

const shortDate = (key: DateKey) =>
  toDate(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Seven days to choose from, with arrows to move between weeks. */
export function WeekStrip({ value, today, onChange }: Props) {
  const { colors } = useTheme();
  const monday = weekStart(value);
  return (
    <View style={styles.strip}>
      <View style={styles.week}>
        <RoundButton icon="back" label="Previous week" onPress={() => onChange(addDays(value, -7))} />
        <AppText variant="heading" style={styles.range}>
          {`${shortDate(monday)} to ${shortDate(addDays(monday, 6))}`}
        </AppText>
        <RoundButton icon="next" label="Next week" onPress={() => onChange(addDays(value, 7))} />
      </View>
      <View style={styles.days}>
        {dayNames.map((name, index) => {
          const key = addDays(monday, index);
          const selected = key === value;
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`${name} ${shortDate(key)}${key === today ? ', today' : ''}`}
              aria-selected={selected}
              onPress={() => onChange(key)}
              style={[styles.day, { backgroundColor: selected ? colors.sky : colors.card }]}>
              <AppText
                variant="caption"
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                color={selected ? colors.onPastel : colors.ink}
                style={styles.name}>
                {name.slice(0, 3)}
              </AppText>
              <View
                style={[
                  styles.date,
                  { backgroundColor: selected ? '#1D1838' : colors.ground },
                  key === today && !selected ? { borderWidth: 1.5, borderColor: colors.ink } : null,
                ]}>
                <AppText
                  variant="label"
                  maxFontSizeMultiplier={1.2}
                  color={selected ? '#FFFFFF' : colors.ink}>
                  {toDate(key).getDate()}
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
  strip: { gap: 12 },
  week: { flexDirection: 'row', alignItems: 'center' },
  range: { flex: 1, textAlign: 'center' },
  days: { flexDirection: 'row', gap: 5 },
  day: { flex: 1, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'flex-end', gap: 5, paddingBottom: 5 },
  name: { fontSize: 13 },
  date: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
