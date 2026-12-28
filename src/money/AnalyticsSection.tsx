import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { ActivityCard } from '@/money/ActivityCard';
import { balanceHistory, groupByCurrency, within } from '@/money/analytics';
import { BalanceChart } from '@/money/BalanceChart';
import { ALL_ACCOUNTS, FilterBar } from '@/money/FilterBar';
import { FlowChart } from '@/money/FlowChart';
import { resolveRange } from '@/money/range';
import { SpendingCard } from '@/money/SpendingCard';
import { usePlanner } from '@/planner/PlannerProvider';

/** Graphs for one currency at a time, all over the same dates. Needs at least one account. */
export function AnalyticsSection() {
  const { accounts, transactions, range: choice, setRange, today } = usePlanner();
  const [chosenCurrency, setCurrency] = useState<string | null>(null);
  const [chosenAccount, setAccount] = useState(ALL_ACCOUNTS);
  const [back, setBack] = useState(0);

  const groups = groupByCurrency(accounts);
  // A choice can disappear, for example when its account is deleted.
  const group = groups.find(({ currency }) => currency === chosenCurrency) ?? groups[0];
  const { currency } = group;
  const one = group.accounts.find(({ id }) => String(id) === chosenAccount);
  const shown = one ? [one] : group.accounts;

  const range = resolveRange(choice, today, back);
  const ids = new Set(shown.map(({ id }) => id));
  const ours = transactions.filter(({ accountId }) => ids.has(accountId));
  const inRange = within(ours, range);
  // Starts each graph afresh, so nothing stays picked from other dates or accounts.
  const view = [currency, one?.id, range.from, range.to].join();

  return (
    <>
      <AppText variant="heading" accessibilityRole="header">
        Analytics
      </AppText>
      <FilterBar
        filters={{ currency, account: one ? chosenAccount : ALL_ACCOUNTS, dates: choice, back }}
        groups={groups}
        today={today}
        onChange={async (next) => {
          await setRange(next.dates);
          setCurrency(next.currency);
          setAccount(next.account);
          setBack(next.back);
        }}
      />
      <FlowChart key={`flow-${view}`} transactions={inRange} range={range} currency={currency} today={today} />
      <BalanceChart
        key={`balance-${view}`}
        history={balanceHistory(shown, ours, range, today)}
        parts={shown.map((account) => ({ account, history: balanceHistory([account], ours, range, today) }))}
        range={range}
        currency={currency}
        today={today}
      />
      <SpendingCard transactions={inRange} accounts={shown} range={range} currency={currency} today={today} />
      <ActivityCard key={`activity-${view}`} transactions={inRange} accounts={shown} currency={currency} today={today} />
    </>
  );
}
