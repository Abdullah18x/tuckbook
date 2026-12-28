import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { DateField } from '@/components/DateField';
import { DayPicker } from '@/components/DayPicker';
import { FormActions, NameField, Problem, Section } from '@/components/Form';
import { RemindField } from '@/components/RemindField';
import { TimeField } from '@/components/TimeField';
import { readForm, type RepeatChoice, TASK_REMINDERS, type TaskFormState } from '@/tasks/formState';
import {
  describeRepeat,
  formatDay,
  nextOccurrence,
  reminderTime,
  type TaskInput,
  toDateKey,
} from '@/tasks/schedule';

const repeatOptions: { value: RepeatChoice; label: string }[] = [
  { value: 'never', label: 'Never' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'custom', label: 'Custom' },
];

/** A line under the options that spells out anything the choices do not make obvious. */
function scheduleNote(task: TaskInput | null, now: Date): string | null {
  if (!task) return null;
  if (task.repeatDays !== 0) {
    const first = nextOccurrence(task, task.startDate);
    const repeat = describeRepeat(task.repeatDays);
    return first && first !== task.startDate ? `${repeat}, starting ${formatDay(first)}.` : `${repeat}.`;
  }
  const at = reminderTime(task, task.startDate);
  return at && at <= now ? 'That reminder time has already passed, so it will not go off.' : null;
}

type Props = {
  initial: TaskFormState;
  now: Date;
  onSave: (task: TaskInput) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function TaskForm({ initial, now, onSave, onDelete }: Props) {
  const [state, setState] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const change = (next: Partial<TaskFormState>) => setState((current) => ({ ...current, ...next }));

  const { task, errors } = readForm(state);
  const shown = submitted ? errors : {};
  const note = scheduleNote(task ?? readForm({ ...state, title: 'x' }).task, now);

  return (
    <>
      <NameField
        label="What needs doing?"
        placeholder="Name your task"
        color="lavender"
        autoFocus={!onDelete}
        value={state.title}
        onChange={(title) => change({ title })}
        error={shown.title}
      />
      <View style={styles.pair}>
        <DateField label="Day" value={state.date} today={toDateKey(now)} onChange={(date) => change({ date })} />
        <TimeField label="Time" value={state.time} onChange={(time) => change({ time })} />
      </View>
      <RemindField presets={TASK_REMINDERS} noun="task" value={state} onChange={change} error={shown.remind} />
      <Section title="Repeat">
        <ChoiceChips
          label="Repeat"
          options={repeatOptions}
          value={state.repeat}
          onChange={(repeat) => change({ repeat })}
        />
        {state.repeat === 'custom' ? (
          <DayPicker value={state.customDays} onChange={(customDays) => change({ customDays })} />
        ) : null}
        <Problem text={shown.repeat} />
      </Section>
      {note ? <AppText variant="caption">{note}</AppText> : null}
      <FormActions
        saveLabel="Save task"
        onSave={() => {
          setSubmitted(true);
          return task ? onSave(task) : undefined;
        }}
        deleteLabel="Delete task"
        deleteQuestion={task?.repeatDays ? 'Delete this task and all its repeats?' : 'Delete this task?'}
        onDelete={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 12 },
});
