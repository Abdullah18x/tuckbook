import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LevelDot } from '@/food/LevelDot';
import type { Hint } from '@/food/stock';

/** One line per color: what might be missing, and what to check. */
export function RecipeHints({ hints }: { hints: Hint[] }) {
  return hints.map(({ level, text }) => (
    <View key={level} style={styles.hint}>
      <View style={styles.dot}>
        <LevelDot level={level} />
      </View>
      <AppText variant="caption" style={styles.text}>
        {text}
      </AppText>
    </View>
  ));
}

const styles = StyleSheet.create({
  hint: { flexDirection: 'row', gap: 8, paddingTop: 3 },
  dot: { height: 18, justifyContent: 'center' },
  text: { flex: 1 },
});
