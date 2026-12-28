import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PressScale } from '@/motion/PressScale';
import { useTheme } from '@/theme/ThemeProvider';
import type { Pastel } from '@/theme/tokens';

type Props<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  color?: Pastel;
  /** Use 'ground' on top of a card. */
  tone?: 'card' | 'ground';
  /** Narrower, to fit four on one line. */
  compact?: boolean;
};

export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  color = 'lavender',
  tone = 'card',
  compact = false,
}: Props<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.row, compact ? styles.closer : null]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressScale
            key={option.value}
            accessibilityRole="radio"
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            style={[
              styles.chip,
              compact ? styles.narrow : null,
              { backgroundColor: selected ? colors[color] : colors[tone], boxShadow: colors.buttonShadow },
            ]}>
            <AppText variant="label" color={selected ? colors.onPastel : colors.ink}>
              {option.label}
            </AppText>
          </PressScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  closer: { gap: 8 },
  narrow: { paddingHorizontal: 12 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 17, justifyContent: 'center' },
});
