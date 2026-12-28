import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { EntryForm } from '@/money/EntryForm';
import { editDebtState, editTransactionState, type EntryResult, newEntryState } from '@/money/formState';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/money'));

/** Adds money in or out, or a debt when `kind` is 'debt'. Edits one when given `transaction` or `debt`. */
export default function MoneyEntryScreen() {
  const params = useLocalSearchParams<{ kind?: 'debt'; transaction?: string; debt?: string }>();
  const planner = usePlanner();
  const { accounts, now, today, saveTransaction, deleteTransaction, saveDebt, deleteDebt, allowReminders } = planner;
  // Read once: the entry leaves the list while this screen is closing after a delete.
  const [transaction] = useState(() =>
    planner.transactions.find((item) => String(item.id) === params.transaction),
  );
  // Money moved by a debt opens the debt, so the two always match.
  const [debt] = useState(() =>
    planner.debts.find(({ id, startEntry, settleEntry }) =>
      params.transaction === undefined
        ? String(id) === params.debt
        : [startEntry, settleEntry].some((entry) => String(entry) === params.transaction),
    ),
  );
  const aboutDebt = params.kind === 'debt' || params.debt !== undefined || debt !== undefined;
  const [initial] = useState(() => {
    const base = newEntryState(aboutDebt ? 'owe' : 'out', today, planner);
    if (debt) return editDebtState(base, debt);
    const account = accounts.find((item) => item.id === transaction?.accountId);
    return transaction && account ? editTransactionState(base, transaction, account.currency) : base;
  });
  const editing = params.transaction !== undefined || params.debt !== undefined;

  const onSave = async (result: EntryResult) => {
    if (result.kind === 'transaction') {
      await saveTransaction(result.item, transaction?.id);
    } else {
      await saveDebt(result.item, debt?.id);
      // The debt is already saved, so a problem here only affects the reminder.
      if (result.item.remindOn && !result.item.settledOn) await allowReminders().catch(() => false);
    }
    goBack();
  };
  const remove = debt
    ? () => deleteDebt(debt.id)
    : transaction
      ? () => deleteTransaction(transaction.id)
      : undefined;

  return (
    <Screen
      title={aboutDebt ? (editing ? 'Edit debt' : 'Add debt or loan') : editing ? 'Edit entry' : 'Add expense'}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {editing && !transaction && !debt ? (
        <AppText>This entry is no longer here.</AppText>
      ) : (
        <EntryForm
          initial={initial}
          accounts={accounts}
          now={now}
          editing={editing}
          savedDebt={debt}
          onSave={onSave}
          onDelete={
            remove
              ? async () => {
                  await remove();
                  goBack();
                }
              : undefined
          }
        />
      )}
    </Screen>
  );
}
