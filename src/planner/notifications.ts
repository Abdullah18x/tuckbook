import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isReminderId, type Reminder } from '@/planner/reminders';

const CHANNEL = 'reminders';

/** iOS keeps at most 64 booked notifications per app, and Android 500 alarms. */
export const REMINDER_LIMIT = Platform.OS === 'ios' ? 60 : 200;

export type ReminderAccess = 'allowed' | 'approximate' | 'off' | 'unsupported';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const isAllowed = (settings: Notifications.NotificationPermissionsStatus) =>
  settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

export async function getReminderAccess(): Promise<ReminderAccess> {
  if (!isAllowed(await Notifications.getPermissionsAsync())) return 'off';
  if (Platform.OS !== 'android') return 'allowed';
  return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'allowed' : 'approximate';
}

/** Android silently drops notifications whose channel does not exist. */
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** Asks to show notifications. Returns false if the phone will not allow it. */
export async function requestReminderAccess(): Promise<boolean> {
  // Android 13 and later only show the question once a channel exists.
  await ensureChannel();
  return isAllowed(await Notifications.requestPermissionsAsync());
}

export async function requestExactReminders() {
  await Notifications.requestExactAlarmPermissionsAsync();
}

/**
 * Makes the phone's booked reminders match `planned`. `rebook` replaces ones
 * that are already booked, which they need after exact timing is switched on.
 */
export async function syncReminders(planned: Reminder[], rebook = false): Promise<void> {
  if (!isAllowed(await Notifications.getPermissionsAsync())) return;
  await ensureChannel();

  const wanted = new Map(planned.map((reminder) => [reminder.id, reminder]));
  for (const { identifier, content } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!isReminderId(identifier)) continue;
    const match = wanted.get(identifier);
    if (!rebook && match && match.title === content.title && match.body === content.body) {
      wanted.delete(identifier);
    } else {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
  for (const { id, title, body, date } of wanted.values()) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
}
