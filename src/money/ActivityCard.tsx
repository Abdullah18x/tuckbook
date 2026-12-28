import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { TaskRow } from '@/components/TaskRow';
import { formatChange } from '@/money/analytics';
import { colorOf } from '@/money/colors';
import { type Account, categoryLabel, type Transaction } from '@/money/money';
import { type DateKey, relativeDay } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

const FEW = 6;

type Props = {
  transactions: Transaction[];
  /** The accounts being looked at. */
  accounts: Account[];
  currency: string;
  today: DateKey;
};

/** Every entry behind the graphs, newest first. */
export function ActivityCard({ transactions, accounts, currency, today }: Props) {
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  if (transactions.length === 0) return null;
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const shown = all ? transactions : transactions.slice(0, FEW);
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <AppText variant="label" accessibilityRole="header">
        Entries
      </AppText>
      {shown.map((item, index) => {
        const account = accounts.length > 1 ? byId.get(item.accountId) : undefined;
        return (
          <View key={item.id}>
            {item.date === shown[index - 1]?.date ? null : (
              <AppText variant="caption" style={styles.day}>
                {relativeDay(item.date, today)}
              </AppText>
            )}
            <View style={styles.row}>
              {account ? <View style={[styles.dot, { backgroundColor: colorOf(account) }]} /> : null}
              <View style={styles.entry}>
                <TaskRow
                  title={item.title || categoryLabel(item.category)}
                  detail={formatChange(item.direction === 'in' ? item.amount : -item.amount, currency)}
                  onOpen={() => router.push({ pathname: '/money-entry', params: { transaction: String(item.id) } })}
                />
              </View>
            </View>
          </View>
        );
      })}
      {transactions.length > FEW ? (
        <Button
          label={all ? 'Show fewer' : `Show all ${transactions.length}`}
          kind="plain"
          tone="ground"
          onPress={() => setAll(!all)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 18 },
  day: { paddingTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  entry: { flex: 1 },
});
