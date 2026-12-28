import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

type PickerFieldProps = {
  label: string;
  value: string;
  onPress: () => void;
  /** Read aloud in place of the label, when the label alone is not clear. */
  name?: string;
  /** Use 'ground' on top of a card. */
  tone?: 'card' | 'ground';
};

/** A card showing a value that opens a pop-up when pressed. */
export function PickerField({ label, value, onPress, name = label, tone = 'card' }: PickerFieldProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.field, { backgroundColor: colors[tone], opacity: pressed ? 0.6 : 1 }]}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="heading">{value}</AppText>
    </Pressable>
  );
}

type PopupProps = { title: string; onClose: () => void; children: ReactNode };

/** A card over a dimmed screen. Pressing outside it or going back closes it. */
export function Popup({ title, onClose, children }: PopupProps) {
  const { colors } = useTheme();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <ScrollView contentContainerStyle={styles.overlay} style={styles.backdrop} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View accessibilityViewIsModal style={[styles.popup, { backgroundColor: colors.card }]}>
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          {children}
        </View>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, gap: 3 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17, 15, 27, 0.6)' },
  overlay: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  popup: { width: '100%', maxWidth: 360, borderRadius: 28, padding: 20, gap: 16 },
});
