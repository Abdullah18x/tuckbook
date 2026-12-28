import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from '@/theme/tokens';

type Props = {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  /** Leaves room for the floating tab bar. */
  hasTabBar?: boolean;
  /** Sits under the title, and stays at the top while the rest scrolls. */
  toolbar?: ReactNode;
  children: ReactNode;
};

export function Screen({ title, subtitle, left, right, hasTabBar = false, toolbar, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const barSpace = hasTabBar ? TAB_BAR_HEIGHT + TAB_BAR_MARGIN : 0;
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: colors.ground }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        // Starts below the status bar, so the toolbar never slides under it.
        style={{ backgroundColor: colors.ground, marginTop: toolbar ? insets.top : 0 }}
        stickyHeaderIndices={toolbar ? [1] : undefined}
        contentContainerStyle={[
          styles.content,
          { paddingTop: (toolbar ? 0 : insets.top) + 16, paddingBottom: insets.bottom + barSpace + 24 },
        ]}>
        <View style={styles.header}>
          {left}
          <View style={styles.titles}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? <AppText variant="caption">{subtitle}</AppText> : null}
          </View>
          {right}
        </View>
        {toolbar ? <View style={[styles.toolbar, { backgroundColor: colors.ground }]}>{toolbar}</View> : null}
        {/* What is there from the start arrives with the screen. Only later changes fade in. */}
        <LayoutAnimationConfig skipEntering>{children}</LayoutAnimationConfig>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16, flexGrow: 1 },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14 },
  titles: { flex: 1 },
  // Reaches past the page margins, so nothing shows beside it while scrolling.
  toolbar: { marginHorizontal: -20, paddingHorizontal: 20, paddingVertical: 8, marginVertical: -8 },
});
