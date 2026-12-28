import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { AccountForm } from '@/money/AccountForm';
import { editAccountState, newAccountState } from '@/money/formState';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/money'));

export default function AccountScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { accounts, saveAccount, deleteAccount } = usePlanner();
  // Read once: the account leaves the list while this screen is closing after a delete.
  const [account] = useState(() => accounts.find((item) => String(item.id) === id));
  const [initial] = useState(() => (account ? editAccountState(account) : newAccountState(accounts)));

  return (
    <Screen
      title={id === undefined ? 'New account' : 'Edit account'}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {id !== undefined && !account ? (
        <AppText>This account is no longer here.</AppText>
      ) : (
        <AccountForm
          initial={initial}
          saved={account}
          used={accounts.map(({ currency }) => currency)}
          onSave={async (item) => {
            await saveAccount(item, account?.id);
            goBack();
          }}
          onDelete={
            account
              ? async () => {
                  await deleteAccount(account.id);
                  goBack();
                }
              : undefined
          }
        />
      )}
    </Screen>
  );
}
