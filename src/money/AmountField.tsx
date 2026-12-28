import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Problem } from '@/components/Form';
import { currencySign, getCurrency, toMoneyInput } from '@/money/currencies';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline, type Pastel } from '@/theme/tokens';

type Props = {
  label: string;
  currency: string;
  value: string;
  onChange: (value: string) => void;
  color: Pastel;
  autoFocus?: boolean;
  error?: string;
  /** Shown under the amount, on the same card. */
  children?: ReactNode;
};

/** The large amount at the top of the money forms. */
export function AmountField({ label, currency, value, onChange, color, autoFocus, error, children }: Props) {
  const { colors } = useTheme();
  return (
    <>
      <View style={[styles.card, { backgroundColor: colors[color] }]}>
        <AppText variant="caption" color={colors.onPastel}>
          {label}
        </AppText>
        <View style={styles.row}>
          <AppText variant="hero" color={colors.onPastel}>
            {currencySign(currency)}
          </AppText>
          <TextInput
            accessibilityLabel={`${label}, in ${getCurrency(currency).name}`}
            autoFocus={autoFocus}
            keyboardType="numeric"
            maxLength={16}
            onChangeText={onChange}
            placeholder={toMoneyInput(0, currency)}
            placeholderTextColor="#4A4468"
            selectionColor={colors.onPastel}
            style={[noOutline, styles.amount, { color: colors.onPastel }]}
            value={value}
          />
        </View>
        {children}
      </View>
      <Problem text={error} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount: { flex: 1, minWidth: 0, minHeight: 60, padding: 0, fontFamily: fonts.semibold, fontSize: 44, letterSpacing: -1.5 },
});
