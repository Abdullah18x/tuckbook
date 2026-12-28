import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { quick } from '@/motion/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How small it gets while held. Large cards need less than small buttons. */
  to?: number;
};

/** A button that gives a little under the finger. */
export function PressScale({ style, to = 0.95, onPressIn, onPressOut, ...rest }: Props) {
  const scale = useSharedValue(1);
  const shrink = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(event) => {
        scale.set(withTiming(to, quick));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withTiming(1, quick));
        onPressOut?.(event);
      }}
      style={[style, shrink]}
    />
  );
}
