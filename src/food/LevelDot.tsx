import { StyleSheet, View } from 'react-native';

import type { Availability } from '@/food/stock';
import { useTheme } from '@/theme/ThemeProvider';

/** Green, yellow or red. Always put words beside it that say the same thing. */
export function LevelDot({ level }: { level: Availability }) {
  const { colors } = useTheme();
  const color = { in: colors.inStock, low: colors.inStock, check: colors.toCheck, out: colors.outOfStock }[level];
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

const styles = StyleSheet.create({ dot: { width: 12, height: 12, borderRadius: 6 } });
