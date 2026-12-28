import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { Problem } from '@/components/Form';
import { Popup } from '@/components/PickerField';
import { RoundButton } from '@/components/RoundButton';
import type { CurrencyGroup } from '@/money/analytics';
import { formatRange, MAX_COUNT, type RangeChoice, resolveRange } from '@/money/range';
import type { DateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

export const ALL_ACCOUNTS = 'all';

export type Filters = {
  currency: string;
  /** An account's id, or ALL_ACCOUNTS. */
  account: string;
  dates: RangeChoice;
  /** How many periods back from the current one. */
  back: number;
};

type Props = {
  filters: Filters;
  groups: CurrencyGroup[];
  today: DateKey;
  onChange: (filters: Filters) => Promise<void>;
};

/** One line saying what the graphs cover, and a button to change it. */
export function FilterBar({ filters, groups, today, onChange }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const { currency, account, dates, back } = filters;
  const accounts = groups.find((group) => group.currency === currency)?.accounts ?? [];
  const chosen = accounts.find(({ id }) => String(id) === account) ?? (accounts.length === 1 ? accounts[0] : undefined);
  return (
    <View style={[styles.bar, { backgroundColor: colors.card }]}>
      <View style={styles.summary}>
        <AppText variant="label">{formatRange(resolveRange(dates, today, back), today)}</AppText>
        <AppText variant="caption">{`${currency}, ${chosen?.name ?? 'all accounts'}`}</AppText>
      </View>
      <RoundButton icon="settings" label="Change filters" tone="ground" onPress={() => setOpen(true)} />
      {open ? (
        <FilterPopup
          initial={filters}
          groups={groups}
          today={today}
          onClose={() => setOpen(false)}
          onDone={async (next) => {
            await onChange(next);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

const kinds: { value: RangeChoice['kind']; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'last', label: 'Recent' },
  { value: 'custom', label: 'Custom' },
];
const units = [
  { value: 'weeks', label: 'Weeks' },
  { value: 'months', label: 'Months' },
] as const;

type PopupProps = {
  initial: Filters;
  groups: CurrencyGroup[];
  today: DateKey;
  onClose: () => void;
  onDone: (filters: Filters) => Promise<void>;
};

function FilterPopup({ initial, groups, today, onClose, onDone }: PopupProps) {
  const { colors } = useTheme();
  const [currency, setCurrency] = useState(initial.currency);
  const [account, setAccount] = useState(initial.account);
  const { dates } = initial;
  const [kind, setKind] = useState(dates.kind);
  // Each kind keeps its own choice, so looking at another one loses nothing.
  const [day, setDay] = useState(dates.kind === 'monthly' ? dates.day : 1);
  const [count, setCount] = useState(dates.kind === 'last' ? dates.count : 3);
  const [unit, setUnit] = useState(dates.kind === 'last' ? dates.unit : 'months');
  const [custom, setCustom] = useState(() => resolveRange(dates, today, initial.back));
  const [back, setBack] = useState(initial.back);
  const [failed, setFailed] = useState(false);
  const choice: RangeChoice =
    kind === 'monthly' ? { kind, day } : kind === 'last' ? { kind, count, unit } : { kind, ...custom };
  const accounts = groups.find((group) => group.currency === currency)?.accounts ?? [];
  /** New dates start from the current period again. */
  const fromNow = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setBack(0);
  };

  return (
    <Popup title="Filters" onClose={onClose}>
      {groups.length > 1 ? (
        <View style={styles.section}>
          <AppText variant="label">Currency</AppText>
          <ChoiceChips
            label="Currency"
            tone="ground"
            options={groups.map((group) => ({ value: group.currency, label: group.currency }))}
            value={currency}
            onChange={(next) => {
              setCurrency(next);
              setAccount(ALL_ACCOUNTS);
            }}
          />
        </View>
      ) : null}
      {accounts.length > 1 ? (
        <View style={styles.section}>
          <AppText variant="label">Account</AppText>
          <ChoiceChips
            label="Account"
            tone="ground"
            options={[
              { value: ALL_ACCOUNTS, label: 'All accounts' },
              ...accounts.map(({ id, name }) => ({ value: String(id), label: name })),
            ]}
            value={account}
            onChange={setAccount}
          />
        </View>
      ) : null}
      <View style={styles.section}>
        <AppText variant="label">Dates</AppText>
        <ChoiceChips label="Dates" tone="ground" options={kinds} value={kind} onChange={fromNow(setKind)} />
      </View>
      {kind === 'monthly' ? (
        <View style={styles.section}>
          <AppText variant="label">Each month starts on day</AppText>
          <View accessibilityRole="radiogroup" accessibilityLabel="Start day" style={styles.days}>
            {Array.from({ length: 31 }, (_, index) => index + 1).map((value) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={`Day ${value}`}
                aria-checked={value === day}
                onPress={() => fromNow(setDay)(value)}
                style={styles.day}>
                <View style={[styles.dot, value === day ? { backgroundColor: colors.lavender } : null]}>
                  <AppText variant="label" maxFontSizeMultiplier={1.2} color={value === day ? colors.onPastel : colors.ink}>
                    {value}
                  </AppText>
                </View>
              </Pressable>
            ))}
          </View>
          {day > 28 ? <AppText variant="caption">Shorter months start on their last day.</AppText> : null}
        </View>
      ) : null}
      {kind === 'last' ? (
        <View style={styles.section}>
          <View style={styles.stepper}>
            <RoundButton icon="minus" label="Fewer" tone="ground" disabled={count <= 1} onPress={() => fromNow(setCount)(count - 1)} />
            <AppText variant="hero" accessibilityLiveRegion="polite">
              {count}
            </AppText>
            <RoundButton icon="plus" label="More" tone="ground" disabled={count >= MAX_COUNT} onPress={() => fromNow(setCount)(count + 1)} />
          </View>
          <ChoiceChips label="Weeks or months" tone="ground" options={units} value={unit} onChange={fromNow(setUnit)} />
        </View>
      ) : null}
      {kind === 'custom' ? (
        <View style={styles.pair}>
          <DateField label="From" tone="ground" value={custom.from} today={today} onChange={(from) => setCustom({ ...custom, from })} />
          <DateField label="To" tone="ground" value={custom.to} today={today} onChange={(to) => setCustom({ ...custom, to })} />
        </View>
      ) : null}
      {kind === 'custom' ? null : (
        <View style={styles.stepper}>
          <RoundButton icon="back" label="Earlier dates" tone="ground" onPress={() => setBack(back + 1)} />
          <AppText variant="label" accessibilityLiveRegion="polite" style={styles.dates}>
            {formatRange(resolveRange(choice, today, back), today)}
          </AppText>
          <RoundButton icon="next" label="Later dates" tone="ground" disabled={back === 0} onPress={() => setBack(back - 1)} />
        </View>
      )}
      <Problem text={failed ? 'That could not be saved. Please try again.' : undefined} />
      <View style={styles.actions}>
        <Button label="Cancel" kind="plain" tone="ground" onPress={onClose} />
        <View style={styles.done}>
          <Button
            label="Done"
            onPress={() => {
              setFailed(false);
              onDone({ currency, account, dates: choice, back: kind === 'custom' ? 0 : back }).catch(() => setFailed(true));
            }}
          />
        </View>
      </View>
    </Popup>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 26, paddingLeft: 18, paddingRight: 8, paddingVertical: 8 },
  summary: { flex: 1 },
  dates: { flex: 1, textAlign: 'center' },
  section: { gap: 10 },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pair: { flexDirection: 'row', gap: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  done: { flex: 1 },
});
