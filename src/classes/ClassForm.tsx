import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  CLASS_REMINDERS,
  type ClassFormState,
  type ClassRepeat,
  MAX_WEEKS,
  readClassForm,
  toggleSession,
  withWeeks,
} from '@/classes/formState';
import {
  type ClassInput,
  type ClassItem,
  type ClassSession,
  planClassReminders,
} from '@/classes/schedule';
import { SessionCard } from '@/classes/SessionCard';
import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { ColorPicker } from '@/components/ColorPicker';
import { DayPicker } from '@/components/DayPicker';
import { FormActions, NameField, Problem, Section } from '@/components/Form';
import { MonthCalendar } from '@/components/MonthCalendar';
import { RemindField } from '@/components/RemindField';
import { RoundButton } from '@/components/RoundButton';
import { type DateKey, dayNames, toDate } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import { classColors } from '@/theme/tokens';

const repeatOptions: { value: ClassRepeat; label: string }[] = [
  { value: 'weekly', label: 'Every week' },
  { value: 'interval', label: 'Every other week' },
  { value: 'custom', label: 'Custom' },
];

const awayLabel = (weeks: number) =>
  weeks === 0 ? 'This week' : weeks === 1 ? 'Next week' : `In ${weeks} weeks`;

/** 'Monday', or a date with the year only when it is not this year. */
const dayTitle = (day: ClassSession['day'], today: DateKey) =>
  typeof day === 'number'
    ? dayNames[day]
    : toDate(day).toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
      });

type Props = {
  initial: ClassFormState;
  /** The class being changed, if any. */
  saved?: ClassItem;
  now: Date;
  today: DateKey;
  /** The day that was open in the timetable. */
  startAt: DateKey;
  onSave: (item: ClassInput) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function ClassForm({ initial, saved, now, today, startAt, onSave, onDelete }: Props) {
  const { colors } = useTheme();
  const [state, setState] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const change = (next: Partial<ClassFormState>) => setState((current) => ({ ...current, ...next }));

  const { item, errors } = readClassForm(state, today, saved);
  const shown = submitted ? errors : {};
  const custom = state.repeat === 'custom';
  const list = custom ? 'dated' : 'weekly';
  const sessions = state[list];
  const changeSessions = (update: (sessions: ClassSession[]) => ClassSession[]) =>
    setState((current) => ({ ...current, [list]: update(current[list]) }));
  const toggle = (day: ClassSession['day']) => changeSessions((current) => toggleSession(current, day));

  const dates = state.dated.map((session) => String(session.day));
  const weekdays = state.weekly.reduce((bits, session) => bits | (1 << Number(session.day)), 0);
  // A list of dates can run out, unlike a repeating class.
  const noneLeft =
    custom && item?.remindMinutes != null && planClassReminders([{ ...item, id: 0 }], now).length === 0;

  return (
    <>
      <NameField
        label="Routine name"
        placeholder="Name your routine"
        color={state.color}
        autoFocus={!onDelete}
        value={state.title}
        onChange={(title) => change({ title })}
        error={shown.title}
      />
      <Section title="Repeat">
        <ChoiceChips
          label="Repeat"
          color="sky"
          options={repeatOptions}
          value={state.repeat}
          onChange={(repeat) => change({ repeat })}
        />
        {state.repeat === 'interval' ? (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.stepper}>
              <RoundButton
                icon="minus"
                label="Fewer weeks"
                tone="ground"
                disabled={state.weeks <= 1}
                onPress={() => setState((current) => withWeeks(current, Math.max(1, current.weeks - 1)))}
              />
              <AppText variant="heading" accessibilityLiveRegion="polite">
                {state.weeks === 1 ? 'Every 1 week' : `Every ${state.weeks} weeks`}
              </AppText>
              <RoundButton
                icon="plus"
                label="More weeks"
                tone="ground"
                disabled={state.weeks >= MAX_WEEKS}
                onPress={() =>
                  setState((current) => withWeeks(current, Math.min(MAX_WEEKS, current.weeks + 1)))
                }
              />
            </View>
            {state.weeks > 1 ? (
              <>
                <AppText variant="caption">The next one is</AppText>
                <ChoiceChips
                  label="The next one is"
                  color="sky"
                  tone="ground"
                  options={Array.from({ length: state.weeks }, (_, weeks) => ({
                    value: String(weeks),
                    label: awayLabel(weeks),
                  }))}
                  value={String(state.weeksAway)}
                  onChange={(weeks) => change({ weeksAway: Number(weeks) })}
                />
              </>
            ) : null}
          </View>
        ) : null}
      </Section>
      <Section title={custom ? 'Dates' : 'Days'}>
        {custom ? (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <MonthCalendar
              color="sky"
              selected={dates}
              today={today}
              startAt={dates.find((day) => day >= today) ?? dates.at(-1) ?? startAt}
              onPick={toggle}
            />
            <AppText variant="caption">Tap each day this routine is on, then set its time and notes.</AppText>
          </View>
        ) : (
          <DayPicker color="sky" value={weekdays} onChange={(next) => toggle(Math.log2(next ^ weekdays))} />
        )}
        {sessions.map((session) => (
          <SessionCard
            key={session.day}
            title={dayTitle(session.day, today)}
            session={session}
            showProblems={submitted}
            onChange={(next) =>
              changeSessions((current) => current.map((entry) => (entry.day === next.day ? next : entry)))
            }
            onRemove={() => toggle(session.day)}
          />
        ))}
        <Problem text={shown.sessions} />
      </Section>
      <RemindField
        presets={CLASS_REMINDERS}
        noun="routine"
        color="sky"
        value={state}
        onChange={change}
        error={shown.remind}
      />
      {noneLeft ? (
        <AppText variant="caption">These reminder times have passed, so none will go off.</AppText>
      ) : null}
      <Section title="Color">
        <ColorPicker
          options={classColors}
          checkColor={colors.onPastel}
          value={state.color}
          onChange={(color) => change({ color })}
        />
      </Section>
      <FormActions
        saveLabel="Save routine"
        onSave={() => {
          setSubmitted(true);
          return item ? onSave(item) : undefined;
        }}
        deleteLabel="Delete routine"
        deleteQuestion={
          custom ? 'Delete this routine and all its dates?' : 'Delete this routine from every week?'
        }
        onDelete={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 14, gap: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
