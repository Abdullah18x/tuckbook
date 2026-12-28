import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { label: string; done: boolean; onToggle: () => void };

/** A round tick, with a larger area to tap. */
export function TickBox({ label, done, onToggle }: Props) {
  const { colors } = useTheme();
  const color = done ? colors.accent : colors.grey;
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={done} onPress={onToggle} style={styles.toggle}>
      <View style={[styles.box, { borderColor: color, backgroundColor: done ? color : undefined }]}>
        {done ? <Icon name="check" color={colors.onAccent} size={16} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  box: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
