import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';

type Props<T extends string> = {
  /** The tick on a chosen color. */
  checkColor?: string;
  options: readonly { value: T; label: string; color: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function ColorPicker<T extends string>({ options, value, onChange, checkColor = '#FFFFFF' }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Color" style={styles.row}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          aria-checked={option.value === value}
          onPress={() => onChange(option.value)}
          style={styles.target}>
          <View style={[styles.dot, { backgroundColor: option.color }]}>
            {option.value === value ? <Icon name="check" color={checkColor} size={20} /> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginLeft: -5 },
  // Shares one row, however many colors there are.
  target: { flex: 1, maxWidth: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { width: '80%', aspectRatio: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
