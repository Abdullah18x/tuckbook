import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { daysBetween, sumFlow, totalBy } from '@/money/analytics';
import { ChartCard } from '@/money/ChartCard';
import { colorOf } from '@/money/colors';
import { formatMoney } from '@/money/currencies';
import { type Account, categoryLabel, type Transaction } from '@/money/money';
import type { DateRange } from '@/money/range';
import type { DateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  transactions: Transaction[];
  /** The accounts being looked at. */
  accounts: Account[];
  range: DateRange;
  currency: string;
  today: DateKey;
};

const splits = [
  { value: 'category', label: 'By category' },
  { value: 'account', label: 'By account' },
] as const;

/** Where the money went, largest first. */
export function SpendingCard({ transactions, accounts, range, currency, today }: Props) {
  const { colors } = useTheme();
  const [split, setSplit] = useState<(typeof splits)[number]['value']>('category');
  const spending = transactions.filter(({ direction }) => direction === 'out');
  const total = sumFlow(spending).out;
  const byAccount = split === 'account' && accounts.length > 1;
  const byId = new Map(accounts.map((account) => [String(account.id), account]));
  const rows = totalBy(spending, ({ category, accountId }) => (byAccount ? String(accountId) : category));
  // Days still to come would make the average look too low.
  const days = daysBetween(range.from, range.to < today ? range.to : today) + 1;

  return (
    <ChartCard
      title="Spending"
      value={formatMoney(total, currency)}
      detail={total > 0 ? `About ${formatMoney(Math.round(total / Math.max(days, 1)), currency)} a day` : 'Nothing spent on these dates.'}>
      {accounts.length > 1 && total > 0 ? (
        <ChoiceChips label="Split spending" tone="ground" options={splits} value={split} onChange={setSplit} />
      ) : null}
      {rows.map(({ key, total: amount }) => {
        const account = byAccount ? byId.get(key) : undefined;
        return (
          <View key={key} style={styles.row}>
            <View style={styles.names}>
              <AppText variant="label" style={styles.name}>
                {account ? account.name : categoryLabel(key)}
              </AppText>
              <AppText variant="label">{formatMoney(amount, currency)}</AppText>
            </View>
            <View style={[styles.track, { backgroundColor: colors.ground }]}>
              <View style={[styles.fill, { width: `${(amount / rows[0].total) * 100}%`, backgroundColor: account ? colorOf(account) : colors.moneyOut }]} />
            </View>
          </View>
        );
      })}
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  row: { gap: 6 },
  names: { flexDirection: 'row', gap: 12 },
  name: { flex: 1 },
  track: { height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  fill: { height: 10, minWidth: 3, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
