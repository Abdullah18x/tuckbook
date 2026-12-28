import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { CIRCLE, tabBarLayout } from '@/components/tabBarLayout';
import { swift } from '@/motion/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { type Pastel, TAB_BAR_HEIGHT, TAB_BAR_MARGIN } from '@/theme/tokens';

export const tabs: Record<string, { label: string; icon: IconName; color: Pastel }> = {
  index: { label: 'Today', icon: 'today', color: 'lavender' },
  timetable: { label: 'Timetable', icon: 'timetable', color: 'sky' },
  notes: { label: 'Notes', icon: 'notes', color: 'butter' },
  money: { label: 'Money', icon: 'money', color: 'mint' },
  food: { label: 'Food', icon: 'food', color: 'pink' },
};

const PADDING = 7;
const ICON = 21;
const GAP = 8;

export function FloatingTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const routes = state.routes.filter((route) => tabs[route.name]);
  const active = routes.findIndex((route) => route.key === state.routes[state.index]?.key);
  const layout = tabBarLayout(width - 2 * (TAB_BAR_MARGIN + PADDING), routes.length);

  /** The open tab. It passes through the numbers in between while sliding. */
  const position = useSharedValue(active);
  useEffect(() => {
    position.set(withTiming(active, swift));
  }, [active, position]);

  const { closed, open } = layout;
  const steps = routes.map((_, index) => index);
  const shades = routes.map((route) => colors[tabs[route.name].color]);
  const pill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(position.get(), steps, shades),
    transform: [{ translateX: position.get() * closed }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.night, bottom: insets.bottom + TAB_BAR_MARGIN }]}>
      <Animated.View style={[styles.pill, { width: open }, pill]} />
      {routes.map((route, index) => (
        <TabFace key={route.key} tab={tabs[route.name]} index={index} position={position} open={open} closed={closed} />
      ))}
      {routes.map((route, index) => {
        const { left, width: size } = layout.place(index, active);
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tabs[route.name].label}
            aria-selected={index === active}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (index !== active && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={[styles.button, { left: PADDING + left, width: size }]}
          />
        );
      })}
    </View>
  );
}

type FaceProps = {
  tab: (typeof tabs)[string];
  index: number;
  position: SharedValue<number>;
  open: number;
  closed: number;
};

/** What a button looks like. It only moves and fades, so sliding never changes the layout. */
function TabFace({ tab, index, position, open, closed }: FaceProps) {
  const { colors } = useTheme();
  const [nameWidth, setNameWidth] = useState(tab.label.length * 8);
  const content = ICON + GAP + nameWidth;

  /** From 0, closed, to 1, open. */
  const openness = useDerivedValue(() => Math.max(0, 1 - Math.abs(position.get() - index)));
  const place = useAnimatedStyle(() => {
    // Everything after the open tab is moved along by the extra width.
    const pushed = Math.min(1, Math.max(0, index - position.get()));
    const middle = (closed - ICON) / 2;
    const inPill = (open - content) / 2;
    const left = index * closed + pushed * (open - closed);
    return { transform: [{ translateX: left + middle + openness.get() * (inPill - middle) }] };
  });
  const whenOpen = useAnimatedStyle(() => ({ opacity: openness.get() }));
  const whenClosed = useAnimatedStyle(() => ({ opacity: 1 - openness.get() }));
  // Hidden for most of the slide, so names never show over the wrong button.
  const name = useAnimatedStyle(() => ({ opacity: Math.max(0, openness.get() * 3 - 2) }));

  return (
    <Animated.View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.face, place]}>
      <Animated.View style={[styles.circle, { backgroundColor: colors.navCircle }, whenClosed]} />
      <Animated.View style={[styles.icon, whenClosed]}>
        <Icon name={tab.icon} color={colors.navIcon} size={ICON} />
      </Animated.View>
      <Animated.View style={[styles.icon, whenOpen]}>
        <Icon name={tab.icon} color={colors.onPastel} size={ICON} />
      </Animated.View>
      <Animated.View
        onLayout={({ nativeEvent }) => setNameWidth(nativeEvent.layout.width)}
        style={[styles.name, name]}>
        <AppText variant="label" color={colors.onPastel} numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {tab.label}
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

const BUTTON = TAB_BAR_HEIGHT - 2 * PADDING;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: TAB_BAR_MARGIN,
    right: TAB_BAR_MARGIN,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    boxShadow: '0 12px 28px rgba(29, 24, 56, 0.24)',
  },
  pill: { position: 'absolute', left: PADDING, top: PADDING, height: BUTTON, borderRadius: BUTTON / 2 },
  button: { position: 'absolute', top: PADDING, height: BUTTON },
  face: { position: 'absolute', left: PADDING, top: PADDING, height: BUTTON, justifyContent: 'center' },
  circle: {
    position: 'absolute',
    left: (ICON - CIRCLE) / 2,
    top: (BUTTON - CIRCLE) / 2,
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
  },
  icon: { position: 'absolute', left: 0, top: (BUTTON - ICON) / 2 },
  name: { marginLeft: ICON + GAP },
});
