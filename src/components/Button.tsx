import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { PressScale } from '@/motion/PressScale';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  label: string;
  onPress: () => void;
  /** Read aloud in place of the label, when the label alone is not clear. */
  name?: string;
  disabled?: boolean;
  /** The last two go on a pastel card. */
  kind?: 'primary' | 'plain' | 'danger' | 'pastelDark' | 'pastelLight';
  /** 'large' fills the width, and is the default for 'primary'. The others start as small pills. */
  size?: 'large' | 'small';
  /** For 'plain' and 'danger'. Use 'ground' on top of a card. */
  tone?: 'card' | 'ground';
};

export function Button({
  label,
  onPress,
  name,
  disabled = false,
  kind = 'primary',
  size = kind === 'primary' ? 'large' : 'small',
  tone = 'card',
}: Props) {
  const { colors } = useTheme();
  const looks = {
    primary: { background: colors.night, text: colors.onNight },
    plain: { background: colors[tone], text: colors.ink },
    danger: { background: colors[tone], text: colors.danger },
    pastelDark: { background: colors.onPastel, text: '#FFFFFF' },
    pastelLight: { background: '#FFFFFF', text: colors.onPastel },
  };
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={name}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        styles[size],
        {
          backgroundColor: looks[kind].background,
          boxShadow: disabled ? undefined : colors.buttonShadow,
          opacity: disabled ? 0.6 : 1,
        },
      ]}>
      <AppText
        variant={size === 'large' ? 'heading' : 'label'}
        color={looks[kind].text}>
        {label}
      </AppText>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 60, borderRadius: 30, paddingHorizontal: 24 },
  small: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, alignSelf: 'flex-start' },
});
