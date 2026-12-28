import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { rise } from '@/motion/motion';
import { useTheme } from '@/theme/ThemeProvider';

type Action = { label: string; detail?: string; icon: IconName; onPress: () => void };
type Props = { title: string; actions: readonly Action[]; onClose: () => void };

/** A short list that opens under the button at the top right of a screen. */
export function ActionMenu({ title, actions, onClose }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View entering={rise}
          accessibilityViewIsModal
          accessibilityRole="menu"
          accessibilityLabel={title}
          style={[styles.menu, { backgroundColor: colors.card, marginTop: insets.top + 74 }]}>
          {actions.map(({ label, detail, icon, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="menuitem"
              accessibilityLabel={detail ? `${label}, ${detail}` : label}
              onPress={() => {
                onClose();
                onPress();
              }}
              style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
              <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
                <Icon name={icon} color={colors.ink} />
              </View>
              <View style={styles.text}>
                <AppText variant="heading">{label}</AppText>
                {detail ? <AppText variant="caption">{detail}</AppText> : null}
              </View>
            </Pressable>
          ))}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17, 15, 27, 0.6)' },
  menu: { alignSelf: 'flex-end', marginRight: 20, width: 270, borderRadius: 26, padding: 8 },
  action: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 8 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
});
