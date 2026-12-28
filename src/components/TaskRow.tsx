import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  title: string;
  /** Can be empty. */
  detail: string;
  /** Shown under the title. */
  note?: string;
  onOpen: () => void;
  /** Leave out for things that cannot be ticked off yet. */
  done?: boolean;
  onToggle?: () => void;
};

export function TaskRow({ title, detail, note, done = false, onOpen, onToggle }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {onToggle ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={title}
          aria-checked={done}
          onPress={onToggle}
          style={styles.toggle}>
          <View
            style={[
              styles.box,
              done
                ? { backgroundColor: colors.accent, borderColor: colors.accent }
                : { borderColor: colors.grey },
            ]}>
            {done ? <Icon name="check" color={colors.onAccent} size={16} /> : null}
          </View>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[`Edit ${title}`, detail, note].filter(Boolean).join(', ')}
        onPress={onOpen}
        style={styles.open}>
        <View style={styles.words}>
          <AppText
            variant="label"
            color={done ? colors.grey : colors.ink}
            style={[styles.title, done ? styles.done : null]}>
            {title}
          </AppText>
          {note ? (
            <AppText variant="caption" numberOfLines={2}>
              {note}
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption">{detail}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  toggle: { width: 48, minHeight: 48, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  open: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, gap: 2, paddingVertical: 4 },
  title: { fontSize: 16 },
  done: { textDecorationLine: 'line-through' },
});
