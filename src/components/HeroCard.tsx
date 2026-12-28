import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { swift } from '@/motion/motion';
import { useTheme } from '@/theme/ThemeProvider';
import type { Pastel } from '@/theme/tokens';

type Props = {
  color: Pastel;
  title: string;
  body: string;
  tag?: string;
  /** From 0 to 1. */
  progress?: number;
  /** Shown at the bottom, such as buttons. */
  children?: ReactNode;
};

/** The ring pattern in the corner of a pastel card. */
export function Rings() {
  return (
    <View style={styles.clip} pointerEvents="none">
      <View style={styles.rings}>
        <Svg width={140} height={140} viewBox="0 0 190 190" fill="none">
          {[86, 56, 26].map((r) => (
            <Circle key={r} cx={95} cy={95} r={r} stroke="#FFFFFF" strokeOpacity={0.38} strokeWidth={16} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

function Progress({ value }: { value: number }) {
  const { colors } = useTheme();
  const shown = useSharedValue(value);
  useEffect(() => {
    shown.set(withTiming(value, swift));
  }, [shown, value]);
  const width = useAnimatedStyle(() => ({ width: `${shown.get() * 100}%` }));
  return <Animated.View style={[styles.fill, { backgroundColor: colors.onPastel }, width]} />;
}

/** Pastel card with the ring pattern that leads each section. */
export function HeroCard({ color, title, body, tag, progress, children }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, tag ? styles.tagged : null, { backgroundColor: colors[color] }]}>
      <Rings />
      {tag ? (
        <View style={styles.tag}>
          <AppText variant="label" color={colors.onPastel} style={styles.tagText}>
            {tag}
          </AppText>
        </View>
      ) : null}
      <AppText variant="hero" color={colors.onPastel} style={styles.title}>
        {title}
      </AppText>
      <AppText color={colors.onPastel}>{body}</AppText>
      {progress === undefined ? null : (
        <View style={styles.track}>
          <Progress value={progress} />
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, paddingHorizontal: 20, paddingTop: 54, paddingBottom: 20, gap: 7 },
  // The rings are clipped here, not by the card, so focusing a button inside can never scroll it.
  clip: { ...StyleSheet.absoluteFill, borderRadius: 26, overflow: 'hidden' },
  rings: { position: 'absolute', right: -40, top: -48 },
  title: { maxWidth: 240 },
  tagged: { paddingTop: 18 },
  tag: { alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 26, backgroundColor: '#FFFFFF' },
  tagText: { fontSize: 13, lineHeight: 17 },
  track: { height: 8, borderRadius: 4, marginTop: 8, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  fill: { height: 8, borderRadius: 4 },
});
