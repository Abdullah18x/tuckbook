import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { editTaskState, newTaskState } from '@/tasks/formState';
import type { TaskInput } from '@/tasks/schedule';
import { TaskForm } from '@/tasks/TaskForm';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { tasks, now, saveTask, deleteTask, allowReminders } = usePlanner();
  // Read once: the task leaves the list while this screen is closing after a delete.
  const [task] = useState(() => tasks.find((item) => String(item.id) === id));
  const [initial] = useState(() => (task ? editTaskState(task) : newTaskState(now)));

  const onSave = async (input: TaskInput) => {
    await saveTask(input, task?.id);
    if (input.remindMinutes !== null) {
      // The task is already saved, so a problem here only affects the reminder.
      // Today shows a notice when reminders are off.
      await allowReminders().catch(() => false);
    }
    goBack();
  };

  const missing = id !== undefined && !task;
  return (
    <Screen
      title={id === undefined ? 'New task' : 'Edit task'}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      {missing ? (
        <AppText>This task is no longer here.</AppText>
      ) : (
        <TaskForm
          initial={initial}
          now={now}
          onSave={onSave}
          onDelete={
            task
              ? async () => {
                  await deleteTask(task.id);
                  goBack();
                }
              : undefined
          }
        />
      )}
    </Screen>
  );
}
