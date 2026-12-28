import { StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { PressScale } from '@/motion/PressScale';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  filled?: boolean;
  /** For deleting. */
  danger?: boolean;
  /** Use 'ground' on top of a card. */
  tone?: 'card' | 'ground';
  disabled?: boolean;
};

export function RoundButton({ icon, label, onPress, filled = false, danger = false, tone = 'card', disabled = false }: Props) {
  const { colors } = useTheme();
  const ink = danger ? colors.danger : colors.ink;
  return (
    <PressScale
      to={0.9}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor: filled ? colors.night : colors[tone],
          boxShadow: disabled ? undefined : colors.buttonShadow,
          opacity: disabled ? 0.4 : 1,
        },
      ]}>
      <Icon name={icon} color={filled ? colors.onNight : ink} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
