import { router } from 'expo-router';
import { useState } from 'react';

import { classesOn } from '@/classes/schedule';
import { DayGrid, type GridItem } from '@/components/DayGrid';
import { HeroCard } from '@/components/HeroCard';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { WeekStrip } from '@/components/WeekStrip';
import { Glide } from '@/motion/Glide';
import { usePlanner } from '@/planner/PlannerProvider';
import { type DateKey, formatTime, occursOn, relativeDay, toTime } from '@/tasks/schedule';

export default function TimetableScreen() {
  const { classes, tasks, now, today } = usePlanner();
  // Null follows today, including past midnight.
  const [picked, setPicked] = useState<DateKey | null>(null);
  const day = picked ?? today;
  const time = toTime(now);

  const items: GridItem[] = classesOn(classes, day).map((item) => {
    const hours = `${formatTime(item.time)} to ${formatTime(item.endTime)}`;
    const isNow = day === today && item.time <= time && time < item.endTime;
    const place = [isNow ? 'Now' : null, item.room || hours].filter(Boolean).join(', ');
    return {
      id: `class-${item.id}-${item.time}`,
      title: item.title,
      detail: place,
      label: ['Edit', `${item.title},`, `${hours}${item.room ? `, ${item.room}` : ''}${isNow ? ', now' : ''}`].join(' '),
      time: item.time,
      endTime: item.endTime,
      color: item.color,
      onPress: () => router.push({ pathname: '/class', params: { id: String(item.id) } }),
    };
  });
  // Finished tasks from earlier days are not kept in memory, so past days show classes only.
  if (day >= today) {
    for (const task of tasks.filter((entry) => occursOn(entry, day))) {
      items.push({
        id: `task-${task.id}`,
        title: task.title,
        detail: formatTime(task.time),
        label: `Edit task ${task.title}, ${formatTime(task.time)}`,
        time: task.time,
        onPress: () => router.push({ pathname: '/task', params: { id: String(task.id) } }),
      });
    }
  }

  return (
    <Screen
      hasTabBar
      title="Timetable"
      subtitle={relativeDay(day, today)}
      right={
        <RoundButton
          icon="plus"
          label="Add routine"
          filled
          onPress={() => router.push({ pathname: '/class', params: { day } })}
        />
      }>
      <WeekStrip value={day} today={today} onChange={(next) => setPicked(next === today ? null : next)} />
      <Glide key={day}>
        {items.length > 0 ? (
          <DayGrid items={items} now={day === today ? time : undefined} />
        ) : classes.length === 0 ? (
          <HeroCard color="sky" title="No routines yet" body="Add a class, a workout or anything else you do regularly." />
        ) : (
          <HeroCard color="sky" title="A free day" body="No routines or tasks are planned." />
        )}
      </Glide>
    </Screen>
  );
}
