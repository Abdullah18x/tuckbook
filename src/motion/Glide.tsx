import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { appear, move } from '@/motion/motion';

/** Fades in, and slides to its new place when something above it comes or goes. */
export function Glide({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={appear} layout={move} style={style}>
      {/* What is inside comes in with it, not one by one on top. */}
      <LayoutAnimationConfig skipEntering>{children}</LayoutAnimationConfig>
    </Animated.View>
  );
}
