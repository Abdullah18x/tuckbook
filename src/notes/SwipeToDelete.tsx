import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { name: string; onDelete: () => void; children: ReactNode };

/** Swiping left uncovers a delete button. Nothing is deleted until it is pressed. */
export function SwipeToDelete({ name, onDelete, children }: Props) {
  const { colors } = useTheme();
  return (
    <Swipeable
      enableTrackpadTwoFingerGesture
      overshootRight={false}
      containerStyle={styles.row}
      renderRightActions={() => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete ${name}`}
          onPress={onDelete}
          style={[styles.action, { backgroundColor: colors.danger }]}>
          <Icon name="trash" color={colors.card} />
          <AppText variant="label" color={colors.card}>
            Delete
          </AppText>
        </Pressable>
      )}>
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: 22 },
  // Slightly smaller than the card, so it never shows around the edges of a closed one.
  action: { width: 92, margin: 1, marginLeft: 8, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 4 },
});
