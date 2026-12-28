import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { PickerField, Popup } from '@/components/PickerField';
import { currencies, getCurrency } from '@/money/currencies';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  label: string;
  value: string;
  onChange: (code: string) => void;
  /** Listed first, such as currencies already in use. */
  suggested?: readonly string[];
};

export function CurrencyPicker({ label, value, onChange, suggested = [] }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const first = [...new Set([value, ...suggested])];
  const options = [...first.map(getCurrency), ...currencies.filter(({ code }) => !first.includes(code))];
  const close = () => setOpen(false);
  return (
    <>
      <View style={styles.field}>
        <PickerField label={label} value={`${value}, ${getCurrency(value).name}`} onPress={() => setOpen(true)} />
      </View>
      {open ? (
        <Popup title={label} onClose={close}>
          <View accessibilityRole="radiogroup" accessibilityLabel={label}>
            {options.map(({ code, name }) => (
              <Pressable
                key={code}
                accessibilityRole="radio"
                accessibilityLabel={`${code}, ${name}`}
                aria-checked={code === value}
                onPress={() => {
                  close();
                  onChange(code);
                }}
                style={styles.option}>
                <AppText variant="heading" style={styles.code}>
                  {code}
                </AppText>
                <AppText style={styles.name}>{name}</AppText>
                {code === value ? <Icon name="check" color={colors.accent} /> : null}
              </Pressable>
            ))}
          </View>
          <Button label="Cancel" kind="plain" tone="ground" onPress={close} />
        </Popup>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row' },
  option: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  code: { width: 48 },
  name: { flex: 1 },
});
