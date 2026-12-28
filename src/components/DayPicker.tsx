import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { dayNames } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import type { Pastel } from '@/theme/tokens';

type Props = {
  /** One bit per weekday, Monday first. */
  value: number;
  onChange: (value: number) => void;
  color?: Pastel;
};

export function DayPicker({ value, onChange, color = 'lavender' }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {dayNames.map((name, index) => {
        const bit = 1 << index;
        const selected = (value & bit) !== 0;
        return (
          <Pressable
            key={name}
            accessibilityRole="checkbox"
            accessibilityLabel={name}
            aria-checked={selected}
            onPress={() => onChange(value ^ bit)}
            style={[styles.day, { backgroundColor: selected ? colors[color] : colors.card }]}>
            <AppText
              variant="label"
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              color={selected ? colors.onPastel : colors.ink}
              style={styles.text}>
              {name.slice(0, 3)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 5 },
  day: { flex: 1, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 14 },
});
