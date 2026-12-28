import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { ColorPicker } from '@/components/ColorPicker';
import { FormActions, NameField, Section } from '@/components/Form';
import { AmountField } from '@/money/AmountField';
import { accountColors } from '@/money/colors';
import { CurrencyPicker } from '@/money/CurrencyPicker';
import { type AccountState, readAccount } from '@/money/formState';
import type { Account, AccountInput } from '@/money/money';

type Props = {
  initial: AccountState;
  saved?: Account;
  /** Currencies already in use. */
  used: readonly string[];
  onSave: (item: AccountInput) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function AccountForm({ initial, saved, used, onSave, onDelete }: Props) {
  const [state, setState] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const change = (next: Partial<AccountState>) => setState((current) => ({ ...current, ...next }));
  const { item, errors } = readAccount(state, saved);
  const shown = submitted ? errors : {};

  return (
    <>
      <NameField
        label="Account name"
        placeholder="Name your account"
        color="mint"
        autoFocus={!saved}
        value={state.name}
        onChange={(name) => change({ name })}
        error={shown.name}
      />
      <AmountField
        label="Balance now"
        currency={state.currency}
        color="mint"
        value={state.balance}
        onChange={(balance) => change({ balance })}
        error={shown.balance}
      />
      {saved ? (
        <AppText variant="caption">
          Changing this corrects the balance without counting it as money in or out. When you’re paid, tap the plus
          button on Money, then Add expense, then Money in.
        </AppText>
      ) : null}
      {saved?.hasEntries ? (
        <AppText variant="caption">
          This account is in {state.currency}. That can’t change now it has money in or out.
        </AppText>
      ) : (
        <CurrencyPicker
          label="Currency"
          value={state.currency}
          suggested={used}
          onChange={(currency) => change({ currency })}
        />
      )}
      <Section title="Color">
        <ColorPicker options={accountColors} value={state.color} onChange={(color) => change({ color })} />
        <AppText variant="caption">Marks this account in the list and in the graphs.</AppText>
      </Section>
      <FormActions
        saveLabel="Save account"
        onSave={() => {
          setSubmitted(true);
          return item ? onSave(item) : undefined;
        }}
        deleteLabel="Delete account"
        deleteQuestion={saved?.hasEntries ? 'Delete this account and all its money in and out?' : 'Delete this account?'}
        onDelete={onDelete}
      />
    </>
  );
}
