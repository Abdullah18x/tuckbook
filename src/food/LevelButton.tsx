import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { LevelDot } from '@/food/LevelDot';
import { levelLabel, nextLevel, type StockLevel } from '@/food/stock';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  title: string;
  level: StockLevel;
  onChange: (level: StockLevel) => void;
  /** One short word, to fit a table. */
  compact?: boolean;
};

/** Shows how much is left. Each tap moves on: in stock, running low, out of stock. */
export function LevelButton({ title, level, onChange, compact = false }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${levelLabel(level)}`}
      accessibilityHint={`Changes it to ${levelLabel(nextLevel(level)).toLowerCase()}`}
      onPress={() => onChange(nextLevel(level))}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.compact : { backgroundColor: colors.ground, boxShadow: colors.buttonShadow },
        { opacity: pressed ? 0.6 : 1 },
      ]}>
      <LevelDot level={level} />
      <AppText variant="label">{compact ? { in: 'In', low: 'Low', out: 'Out' }[level] : levelLabel(level)}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, minWidth: 136, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Fills its cell, so it is easy to tap.
  compact: { alignSelf: 'stretch', flexGrow: 1, minWidth: 0, borderRadius: 0, paddingHorizontal: 8, gap: 5 },
});
