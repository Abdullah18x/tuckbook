import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { classesOn } from '@/classes/schedule';
import { AppText } from '@/components/AppText';
import { HeroCard } from '@/components/HeroCard';
import { ReminderNotice } from '@/components/ReminderNotice';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { TaskRow } from '@/components/TaskRow';
import { Glide } from '@/motion/Glide';
import { type AgendaItem, buildAgenda, type Headline, pickHeadline } from '@/tasks/agenda';
import { formatTime, relativeDay, toTime } from '@/tasks/schedule';
import { usePlanner } from '@/planner/PlannerProvider';
import { useTheme } from '@/theme/ThemeProvider';

export default function TodayScreen() {
  const { tasks, completions, classes, debts, now, today, setDone } = usePlanner();
  const [failed, setFailed] = useState(false);
  const { overdue, due, upcoming } = buildAgenda(tasks, completions, today);

  const todaysClasses = classesOn(classes, today);

  const toggle = async (item: AgendaItem) => {
    try {
      await setDone(item.task.id, item.date, !item.done);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  const open = (item: AgendaItem) =>
    router.push({ pathname: '/task', params: { id: String(item.task.id) } });
  const day = (item: AgendaItem) => relativeDay(item.date, today);

  return (
    <Screen
      hasTabBar
      title="Today"
      subtitle={now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      right={
        <View style={styles.buttons}>
          <RoundButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
          <RoundButton icon="plus" label="Add task" filled onPress={() => router.push('/task')} />
        </View>
      }>
      <Summary headline={pickHeadline(due, todaysClasses, toTime(now))} due={due} />
      {[...tasks, ...classes].some((item) => item.remindMinutes !== null) ||
      debts.some((debt) => debt.remindOn && !debt.settledOn) ? <ReminderNotice /> : null}
      {failed ? (
        <AppText accessibilityRole="alert">That change could not be saved. Please try again.</AppText>
      ) : null}

      {overdue.length > 0 ? (
        <Group title="Still to do">
          {overdue.map((item) => (
            <Glide key={item.task.id}>
              <TaskRow
                title={item.task.title}
                detail={day(item)}
                done={item.done}
                onToggle={() => toggle(item)}
                onOpen={() => open(item)}
              />
            </Glide>
          ))}
        </Group>
      ) : null}
      {todaysClasses.length > 0 ? (
        <Group title="Routines">
          {todaysClasses.map((item) => (
            <Glide key={`${item.id}-${item.time}`}>
              <TaskRow
                title={item.title}
                detail={formatTime(item.time)}
                note={item.room}
                onOpen={() => router.push({ pathname: '/class', params: { id: String(item.id) } })}
              />
            </Glide>
          ))}
        </Group>
      ) : null}
      {due.length > 0 ? (
        <Group title="Tasks" detail={`${due.filter((item) => item.done).length} of ${due.length} done`}>
          {due.map((item) => (
            <Glide key={item.task.id}>
              <TaskRow
                title={item.task.title}
                detail={formatTime(item.task.time)}
                done={item.done}
                onToggle={() => toggle(item)}
                onOpen={() => open(item)}
              />
            </Glide>
          ))}
        </Group>
      ) : null}
      {upcoming.length > 0 ? (
        <Group title="Coming up">
          {upcoming.map((item) => (
            <Glide key={item.task.id}>
              <TaskRow
                title={item.task.title}
                detail={`${day(item)}, ${formatTime(item.task.time)}`}
                onOpen={() => open(item)}
              />
            </Glide>
          ))}
        </Group>
      ) : null}
    </Screen>
  );
}

function Summary({ headline, due }: { headline: Headline; due: AgendaItem[] }) {
  const progress = due.length > 0 ? due.filter((item) => item.done).length / due.length : undefined;
  switch (headline.kind) {
    case 'empty':
      return (
        <HeroCard color="lavender" title="Nothing planned today" body="Tap the plus button to add a task." />
      );
    case 'finished':
      return (
        <HeroCard
          color="lavender"
          tag="All done"
          title="That’s everything for today"
          body="Enjoy the rest of your day."
          progress={progress}
        />
      );
    case 'missed':
      return (
        <HeroCard
          color="lavender"
          tag="Not done yet"
          title={headline.title}
          body={formatTime(headline.time)}
          progress={progress}
        />
      );
    default: {
      const when =
        headline.kind === 'now' && headline.endTime
          ? `Until ${formatTime(headline.endTime)}`
          : formatTime(headline.time);
      return (
        <HeroCard
          color="lavender"
          tag={headline.kind === 'now' ? 'Now' : 'Up next'}
          title={headline.title}
          body={headline.room ? `${when}, ${headline.room}` : when}
          progress={progress}
        />
      );
    }
  }
}

function Group({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: colors.card }]}>
      <View style={styles.groupHeader}>
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        {detail ? <AppText variant="caption">{detail}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8 },
  group: { borderRadius: 22, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 4 },
});
