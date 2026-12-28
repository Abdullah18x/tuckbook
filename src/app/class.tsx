import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ClassForm } from '@/classes/ClassForm';
import { editClassState, newClassState } from '@/classes/formState';
import type { ClassInput } from '@/classes/schedule';
import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/timetable'));

export default function ClassScreen() {
  const { id, day } = useLocalSearchParams<{ id?: string; day?: string }>();
  const { classes, now, today, saveClass, deleteClass, allowReminders } = usePlanner();
  // Read once: the class leaves the list while this screen is closing after a delete.
  const [item] = useState(() => classes.find((entry) => String(entry.id) === id));
  const [startAt] = useState(() => (day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : today));
  const [initial] = useState(() => (item ? editClassState(item, today) : newClassState(startAt)));

  const onSave = async (input: ClassInput) => {
    await saveClass(input, item?.id);
    if (input.remindMinutes !== null) {
      // The class is already saved, so a problem here only affects the reminder.
      await allowReminders().catch(() => false);
    }
    goBack();
  };

  return (
    <Screen
      title={id === undefined ? 'New routine' : 'Edit routine'}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {id !== undefined && !item ? (
        <AppText>This routine is no longer here.</AppText>
      ) : (
        <ClassForm
          initial={initial}
          saved={item}
          now={now}
          today={today}
          startAt={startAt}
          onSave={onSave}
          onDelete={
            item
              ? async () => {
                  await deleteClass(item.id);
                  goBack();
                }
              : undefined
          }
        />
      )}
    </Screen>
  );
}
