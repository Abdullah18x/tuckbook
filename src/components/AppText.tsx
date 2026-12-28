import { StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

type Props = TextProps & { variant?: keyof typeof styles; color?: string };

export function AppText({ variant = 'body', color, style, ...rest }: Props) {
  const { colors } = useTheme();
  const fallback = variant === 'caption' ? colors.grey : colors.ink;
  return <Text {...rest} style={[styles[variant], { color: color ?? fallback }, style]} />;
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 29, lineHeight: 34, letterSpacing: -0.9 },
  hero: { fontFamily: fonts.semibold, fontSize: 27, lineHeight: 32, letterSpacing: -0.8 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24, letterSpacing: -0.25 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 18 },
});
