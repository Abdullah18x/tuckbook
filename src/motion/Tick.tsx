import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { swift } from '@/motion/motion';
import { useTheme } from '@/theme/ThemeProvider';

/** The circle of a tick box. It fills from the middle. */
export function Tick({ done, size }: { done: boolean; size: number }) {
  const { colors } = useTheme();
  const filled = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    filled.set(withTiming(done ? 1 : 0, swift));
  }, [done, filled]);
  const fill = useAnimatedStyle(() => ({ opacity: filled.get(), transform: [{ scale: 0.4 + 0.6 * filled.get() }] }));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={round}>
      <View style={[StyleSheet.absoluteFill, round, styles.ring, { borderColor: done ? colors.accent : colors.grey }]} />
      <Animated.View style={[StyleSheet.absoluteFill, round, styles.fill, { backgroundColor: colors.accent }, fill]}>
        <Icon name="check" color={colors.onAccent} size={16} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 1.5 },
  fill: { alignItems: 'center', justifyContent: 'center' },
});
