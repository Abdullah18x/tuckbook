import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline } from '@/theme/tokens';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Accepts digits only, up to this many. */
  digits?: number;
};

/** A one-line text field that matches the picker fields beside it. */
export function TextField({ label, value, onChange, placeholder, digits }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.field, { backgroundColor: colors.card }]}>
      <AppText variant="caption">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        keyboardType={digits ? 'number-pad' : 'default'}
        maxLength={digits ?? 60}
        onChangeText={(text) => onChange(digits ? text.replace(/[^0-9]/g, '') : text)}
        placeholder={placeholder}
        placeholderTextColor={colors.grey}
        style={[noOutline, styles.input, { color: colors.ink }]}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, gap: 1 },
  input: { minHeight: 32, padding: 0, fontFamily: fonts.semibold, fontSize: 17 },
});
