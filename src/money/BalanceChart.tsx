import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { type BalanceHistory, daysBetween, formatChange } from '@/money/analytics';
import { AxisEnds, ChartCard, Legend } from '@/money/ChartCard';
import { colorOf } from '@/money/colors';
import { formatMoney } from '@/money/currencies';
import type { Account } from '@/money/money';
import type { DateRange } from '@/money/range';
import { type DateKey, formatDay, relativeDay } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  /** All the accounts together. */
  history: BalanceHistory | null;
  /** Each account by itself. */
  parts: { account: Account; history: BalanceHistory | null }[];
  range: DateRange;
  currency: string;
  today: DateKey;
};

const amountsOf = ({ start, days }: BalanceHistory) => [start, ...days.map(({ balance }) => balance)];

const HEIGHT = 120;
/** Room for the marker at the edges. */
const PAD = 7;

/** What the accounts held each day, with a line for each one and for the total. Pressing or dragging along the line picks a day. */
export function BalanceChart({ history, parts, range, currency, today }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (!history) {
    return (
      <ChartCard title="Money over time" value="–" detail="Nothing to show for these dates. The line runs from the day you added the account until today.">
        {null}
      </ChartCard>
    );
  }

  // Position 0 is the start of the first day, and every later one is the end of a day.
  const { days } = history;
  const amounts = amountsOf(history);
  const last = days.length;
  const index = Math.min(picked ?? last, last);
  const balance = amounts[index];
  const when = index === 0 ? `Start of ${formatDay(history.from)}` : relativeDay(days[index - 1].day, today);
  const span = daysBetween(range.from, range.to) + 1;
  const lead = daysBetween(range.from, history.from);
  const several = parts.length > 1;
  const accountLines = several
    ? parts.flatMap(({ account, history: own }) =>
        own ? [{ account, amounts: amountsOf(own), lead: daysBetween(range.from, own.from) }] : [],
      )
    : [];
  let [low, high] = [amounts[0], amounts[0]];
  for (const list of [amounts, ...accountLines.map((line) => line.amounts)]) {
    for (const amount of list) {
      low = Math.min(low, amount);
      high = Math.max(high, amount);
    }
  }
  const lineColor = several ? colors.ink : colorOf(parts[0].account);
  const inner = Math.max(width - PAD * 2, 1);
  const x = (at: number, from = lead) => PAD + ((from + at) / span) * inner;
  const y = (amount: number) =>
    high === low ? HEIGHT / 2 : PAD + (1 - (amount - low) / (high - low)) * (HEIGHT - PAD * 2);
  const draw = (list: number[], from: number) =>
    list.map((amount, at) => `${at ? 'L' : 'M'}${x(at, from).toFixed(1)} ${y(amount).toFixed(1)}`).join('');
  const line = draw(amounts, lead);
  const legend = accountLines.map(({ account, amounts: own, lead: from }) => {
    // Undefined before this account was added.
    const held = own[lead + index - from];
    return {
      color: colorOf(account),
      text: `${account.name} ${held === undefined ? '–' : formatMoney(held, currency)}`,
    };
  });

  const pick = (position: number) => {
    const at = Math.round(((position - PAD) / inner) * span) - lead;
    setPicked(Math.max(0, Math.min(last, at)));
  };

  return (
    <ChartCard
      title="Money over time"
      value={formatMoney(balance, currency)}
      detail={index === 0 ? when : `${when}, ${formatChange(days[index - 1].change, currency)} from money in and out`}>
      {several ? <Legend items={[{ color: lineColor, text: 'Total' }, ...legend]} /> : null}
      <View>
        <AppText variant="caption" style={styles.bound}>
          {formatMoney(high, currency)}
        </AppText>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Money over time"
          accessibilityValue={{ text: `${when}, ${formatMoney(balance, currency)}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) =>
            setPicked(Math.max(0, Math.min(last, index + (nativeEvent.actionName === 'increment' ? 1 : -1))))
          }
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={({ nativeEvent }) => pick(nativeEvent.locationX)}
          onResponderMove={({ nativeEvent }) => pick(nativeEvent.locationX)}
          style={[styles.plot, { borderColor: colors.line }]}>
          {width > 0 ? (
            // Touches go to the plot, so positions are always measured from its left edge.
            <View pointerEvents="none">
              <Svg width={width} height={HEIGHT}>
                {picked === null ? null : (
                  <Line x1={x(index)} x2={x(index)} y1={0} y2={HEIGHT} stroke={colors.line} strokeWidth={1.5} />
                )}
                {several ? null : <Path d={`${line}L${x(last).toFixed(1)} ${HEIGHT}L${x(0).toFixed(1)} ${HEIGHT}Z`} fill={lineColor} fillOpacity={0.1} />}
                {accountLines.map(({ account, amounts: own, lead: from }) => (
                  <Path key={account.id} d={draw(own, from)} fill="none" stroke={colorOf(account)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                ))}
                <Path d={line} fill="none" stroke={lineColor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                <Circle cx={x(index)} cy={y(balance)} r={5} fill={lineColor} stroke={colors.card} strokeWidth={2} />
              </Svg>
            </View>
          ) : null}
        </View>
        {high === low ? null : (
          <AppText variant="caption" style={styles.bound}>
            {formatMoney(low, currency)}
          </AppText>
        )}
        <AxisEnds range={range} today={today} />
      </View>
    </ChartCard>
  );
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT + 2, borderTopWidth: 1, borderBottomWidth: 1 },
  bound: { fontSize: 12, textAlign: 'right' },
});
