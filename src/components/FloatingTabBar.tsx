import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { type Pastel, TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from '@/theme/tokens';

export const tabs: Record<string, { label: string; icon: IconName; color: Pastel }> = {
  index: { label: 'Today', icon: 'today', color: 'lavender' },
  timetable: { label: 'Timetable', icon: 'timetable', color: 'sky' },
  notes: { label: 'Notes', icon: 'notes', color: 'butter' },
  money: { label: 'Money', icon: 'money', color: 'mint' },
  food: { label: 'Food', icon: 'food', color: 'pink' },
};

export function FloatingTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.night, bottom: insets.bottom + TAB_BAR_MARGIN }]}>
      {state.routes.map((route, index) => {
        const tab = tabs[route.name];
        if (!tab) return null;
        const active = index === state.index;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            aria-selected={active}
            onPress={onPress}
            style={active ? [styles.active, { backgroundColor: colors[tab.color] }] : styles.inactive}>
            {active ? (
              <>
                <Icon name={tab.icon} color={colors.onPastel} size={21} />
                <AppText variant="label" color={colors.onPastel} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {tab.label}
                </AppText>
              </>
            ) : (
              <View style={[styles.circle, { backgroundColor: colors.navCircle }]}>
                <Icon name={tab.icon} color={colors.navIcon} size={20} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: TAB_BAR_MARGIN,
    right: TAB_BAR_MARGIN,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    padding: 7,
    gap: 3,
    flexDirection: 'row',
    alignItems: 'center',
    boxShadow: '0 12px 28px rgba(29, 24, 56, 0.24)',
  },
  active: {
    height: 50,
    borderRadius: 25,
    paddingLeft: 14,
    paddingRight: 17,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inactive: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
