import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { FormActions, Problem, Section } from '@/components/Form';
import { TextField } from '@/components/TextField';
import { AmountField } from '@/money/AmountField';
import { CurrencyPicker } from '@/money/CurrencyPicker';
import {
  accountsFor,
  type EntryMode,
  type EntryResult,
  type EntryState,
  isTransaction,
  readEntry,
  type RemindChoice,
  withCurrency,
  withSettled,
} from '@/money/formState';
import { type Account, categories, type Debt, DEBT_REMINDER_TIME, planDebtReminders, sources } from '@/money/money';
import { formatTime, toDateKey } from '@/tasks/schedule';
import type { Pastel } from '@/theme/tokens';

const modes: { value: EntryMode; label: string }[] = [
  { value: 'out', label: 'Money out' },
  { value: 'in', label: 'Money in' },
  { value: 'owe', label: 'I owe' },
  { value: 'owed', label: 'Owed to me' },
];
const looks: Record<EntryMode, { label: string; color: Pastel }> = {
  out: { label: 'You spent', color: 'mint' },
  in: { label: 'You got', color: 'lavender' },
  owe: { label: 'You owe', color: 'pink' },
  owed: { label: 'They owe you', color: 'sky' },
};
const remindOptions: { value: RemindChoice; label: string }[] = [
  { value: 'none', label: 'No reminder' },
  { value: 'week', label: 'In a week' },
  { value: 'day', label: 'Pick a day' },
];

type Props = {
  initial: EntryState;
  accounts: Account[];
  now: Date;
  /** Whether this changes something already saved. */
  editing: boolean;
  savedDebt?: Debt;
  onSave: (result: EntryResult) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function EntryForm({ initial, accounts, now, editing, savedDebt, onSave, onDelete }: Props) {
  const [state, setState] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const change = (next: Partial<EntryState>) => setState((current) => ({ ...current, ...next }));

  const today = toDateKey(now);
  const { result, errors } = readEntry(state, accounts, today, savedDebt?.settledOn);
  const shown = submitted ? errors : {};
  const transaction = isTransaction(state.mode);
  const incoming = state.mode === 'in';
  const { label, color } = looks[state.mode];
  const account = accounts.find((item) => item.id === state.accountId);
  const reminderPassed =
    result?.kind === 'debt' &&
    result.item.remindOn !== null &&
    result.item.settledOn === null &&
    planDebtReminders([{ ...result.item, id: 0 }], now).length === 0;

  return (
    <>
      <ChoiceChips
        label="Which way"
        color={color}
        options={modes.filter(({ value }) => isTransaction(value) === transaction)}
        value={state.mode}
        onChange={(mode) => change({ mode })}
      />
      <AmountField
        label={label}
        currency={transaction ? (account?.currency ?? state.currency) : state.currency}
        color={color}
        autoFocus={!editing}
        value={state.amount}
        onChange={(amount) => change({ amount })}
        error={shown.amount}
      />
      {transaction ? (
        <>
          <View style={styles.pair}>
            <TextField
              label="What for"
              placeholder="Optional"
              value={state.title}
              onChange={(title) => change({ title })}
            />
            <DateField label="Day" value={state.date} today={today} onChange={(date) => change({ date })} />
          </View>
          <Problem text={shown.date} />
          {incoming ? (
            <Section title="Came from">
              <ChoiceChips
                label="Came from"
                color={color}
                options={sources}
                value={state.source}
                onChange={(source) => change({ source })}
              />
            </Section>
          ) : (
            <Section title="Category">
              <ChoiceChips
                label="Category"
                color={color}
                options={categories}
                value={state.category}
                onChange={(category) => change({ category })}
              />
            </Section>
          )}
          <Section title={incoming ? 'Paid into' : 'Paid from'}>
            <ChoiceChips
              label={incoming ? 'Paid into' : 'Paid from'}
              color={color}
              options={accounts.map(({ id, name, currency }) => ({ value: String(id), label: `${name}, ${currency}` }))}
              value={String(state.accountId)}
              onChange={(id) => change({ accountId: Number(id) })}
            />
            <Problem text={shown.account} />
          </Section>
        </>
      ) : (
        <>
          <View style={styles.pair}>
            <TextField label="Who" placeholder="Name" value={state.person} onChange={(person) => change({ person })} />
            <TextField
              label="What for"
              placeholder="Optional"
              value={state.reason}
              onChange={(reason) => change({ reason })}
            />
          </View>
          <Problem text={shown.person} />
          <CurrencyPicker
            label="Currency"
            value={state.currency}
            suggested={accounts.map(({ currency }) => currency)}
            onChange={(currency) => setState((current) => withCurrency(current, accounts, currency))}
          />
          <DebtAccount
            title={state.mode === 'owed' ? 'Lent from' : 'Borrowed into'}
            accounts={accountsFor(accounts, state.currency)}
            color={color}
            value={state.startAccount}
            onChange={(startAccount) => change({ startAccount })}
          />
          {editing ? (
            <Section title="Status">
              <ChoiceChips
                label="Status"
                color={color}
                options={[
                  { value: 'open', label: 'Not settled' },
                  { value: 'settled', label: 'Settled' },
                ]}
                value={state.settled ? 'settled' : 'open'}
                onChange={(status) => setState((current) => withSettled(current, status === 'settled'))}
              />
            </Section>
          ) : null}
          {state.settled ? (
            <DebtAccount
              title={state.mode === 'owed' ? 'Paid back into' : 'Paid back from'}
              accounts={accountsFor(accounts, state.currency)}
              color={color}
              value={state.settleAccount}
              onChange={(settleAccount) => change({ settleAccount })}
            />
          ) : null}
          {state.settled ? null : (
            <Section title="Remind me to settle up">
              <ChoiceChips
                label="Remind me to settle up"
                color={color}
                options={remindOptions}
                value={state.remind}
                onChange={(remind) => change({ remind })}
              />
              {state.remind === 'day' ? (
                <View style={styles.pair}>
                  <DateField
                    label="Reminder day"
                    value={state.remindOn}
                    today={today}
                    onChange={(remindOn) => change({ remindOn })}
                  />
                </View>
              ) : null}
              {state.remind === 'none' ? null : (
                <AppText variant="caption">
                  {reminderPassed
                    ? 'That reminder time has passed, so it won’t go off.'
                    : `You’ll get it at ${formatTime(DEBT_REMINDER_TIME)}.`}
                </AppText>
              )}
            </Section>
          )}
        </>
      )}
      <FormActions
        saveLabel={transaction ? (incoming ? 'Save money in' : 'Save expense') : 'Save debt'}
        onSave={() => {
          setSubmitted(true);
          return result ? onSave(result) : undefined;
        }}
        deleteLabel={transaction ? 'Delete entry' : 'Delete debt'}
        deleteQuestion={transaction ? 'Delete this entry? The account balance changes to match.' : 'Delete this debt? Any account it changed goes back to how it was.'}
        onDelete={onDelete}
      />
    </>
  );
}

type DebtAccountProps = {
  title: string;
  accounts: Account[];
  color: Pastel;
  value: number | null;
  onChange: (account: number | null) => void;
};

/** Asks which balance the money moves in or out of, if any. */
function DebtAccount({ title, accounts, color, value, onChange }: DebtAccountProps) {
  if (accounts.length === 0) return null;
  return (
    <Section title={title}>
      <ChoiceChips
        label={title}
        color={color}
        options={[
          ...accounts.map(({ id, name }) => ({ value: String(id), label: name })),
          { value: 'none', label: 'Don’t change a balance' },
        ]}
        value={value === null ? 'none' : String(value)}
        onChange={(next) => onChange(next === 'none' ? null : Number(next))}
      />
      <AppText variant="caption">
        {value === null
          ? 'Your balances and graphs stay as they are.'
          : 'This changes the account’s balance and shows in your graphs.'}
      </AppText>
    </Section>
  );
}

const styles = StyleSheet.create({ pair: { flexDirection: 'row', gap: 12 } });
