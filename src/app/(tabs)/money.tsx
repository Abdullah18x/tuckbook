import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionMenu } from '@/components/ActionMenu';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { HeroCard } from '@/components/HeroCard';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { AccountsCard } from '@/money/AccountsCard';
import { AnalyticsSection } from '@/money/AnalyticsSection';
import { formatMoney } from '@/money/currencies';
import { type Debt, debtTitle } from '@/money/money';
import { PressScale } from '@/motion/PressScale';
import { usePlanner } from '@/planner/PlannerProvider';
import { relativeDay } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

export default function MoneyScreen() {
  const { accounts, debts } = usePlanner();
  const [adding, setAdding] = useState(false);
  const hasAccount = accounts.length > 0;

  return (
    <Screen hasTabBar title="Money" right={<RoundButton icon="plus" label="Add" filled onPress={() => setAdding(true)} />}>
      {adding ? (
        <ActionMenu
          title="Add"
          onClose={() => setAdding(false)}
          actions={[
            { label: 'Add account', icon: 'money', onPress: () => router.push('/account') },
            // Money has to come out of an account, so there must be one first.
            ...(hasAccount
              ? [
                  {
                    label: 'Add expense',
                    detail: 'Or money coming in',
                    icon: 'swap' as const,
                    onPress: () => router.push('/money-entry'),
                  },
                ]
              : []),
            {
              label: 'Add debt or loan',
              icon: 'people',
              onPress: () => router.push({ pathname: '/money-entry', params: { kind: 'debt' } }),
            },
          ]}
        />
      ) : null}
      {hasAccount ? (
        <AccountsCard accounts={accounts} />
      ) : (
        <HeroCard color="mint" title="No accounts yet" body="Tap the plus button to add a bank account, card or cash." />
      )}
      <Debts debts={debts} />
      {hasAccount ? <AnalyticsSection /> : null}
    </Screen>
  );
}

function Debts({ debts }: { debts: Debt[] }) {
  const [showSettled, setShowSettled] = useState(false);
  const open = debts.filter((debt) => !debt.settledOn);
  const settled = debts.filter((debt) => debt.settledOn);
  if (debts.length === 0) return null;
  return (
    <>
      <AppText variant="heading" accessibilityRole="header">
        Debts
      </AppText>
      {open.length > 0 ? (
        <View style={styles.grid}>
          {open.map((debt) => (
            <DebtCard key={debt.id} debt={debt} />
          ))}
        </View>
      ) : (
        <AppText variant="caption">Everything is settled.</AppText>
      )}
      {settled.length > 0 ? (
        <Button
          label={showSettled ? 'Hide settled debts' : `Show settled debts (${settled.length})`}
          kind="plain"
          onPress={() => setShowSettled(!showSettled)}
        />
      ) : null}
      {showSettled ? (
        <View style={styles.grid}>
          {settled.map((debt) => (
            <DebtCard key={debt.id} debt={debt} />
          ))}
        </View>
      ) : null}
    </>
  );
}

function DebtCard({ debt }: { debt: Debt }) {
  const { colors } = useTheme();
  const { today } = usePlanner();
  const amount = formatMoney(debt.amount, debt.currency);
  const tag = debt.settledOn ? `Settled ${relativeDay(debt.settledOn, today).toLowerCase()}` : debt.reason;
  return (
    <PressScale
      to={0.97}
      accessibilityRole="button"
      accessibilityLabel={['Edit', debtTitle(debt), amount, tag].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/money-entry', params: { debt: String(debt.id) } })}
      style={[styles.debt, { backgroundColor: colors.card }]}>
      <AppText variant="caption">{debtTitle(debt)}</AppText>
      <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit style={styles.debtAmount}>
        {amount}
      </AppText>
      {tag ? (
        <View style={[styles.tag, { backgroundColor: colors[debt.direction === 'owe' ? 'pink' : 'sky'] }]}>
          <AppText variant="caption" numberOfLines={1} color={colors.onPastel}>
            {tag}
          </AppText>
        </View>
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  // Always two columns, so a debt on its own is the same size as the rest.
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  debt: { width: '48.5%', borderRadius: 22, padding: 14, gap: 4 },
  debtAmount: { fontSize: 22, lineHeight: 28 },
  tag: { alignSelf: 'flex-start', maxWidth: '100%', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
});
