import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminder } from '@/planner/reminders';
import { syncReminders } from '@/planner/notifications';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const api = jest.mocked(Notifications);
const reminder = (id: string, title = 'Read'): Reminder => ({ id, title, body: 'Today', date: new Date(2027, 0, 11), day: '2027-01-11' });
const booked = (identifier: string, title = 'Read') =>
  ({ identifier, content: { title, body: 'Today' }, trigger: null }) as Notifications.NotificationRequest;
const scheduled = () => api.scheduleNotificationAsync.mock.calls.map(([request]) => request.identifier);
const cancelled = () => api.cancelScheduledNotificationAsync.mock.calls.map(([id]) => id);

beforeEach(() => {
  jest.clearAllMocks();
  api.getPermissionsAsync.mockResolvedValue({ granted: true } as Notifications.NotificationPermissionsStatus);
  api.getAllScheduledNotificationsAsync.mockResolvedValue([
    booked('task-1'),
    booked('task-2', 'Old name'),
    booked('class-3'),
    booked('other'),
  ]);
});

it('changes only what is different', async () => {
  await syncReminders([reminder('task-1'), reminder('task-2'), reminder('class-4')]);
  expect(cancelled()).toEqual(['task-2', 'class-3']);
  expect(scheduled()).toEqual(['task-2', 'class-4']);
});

it('books everything again when asked', async () => {
  await syncReminders([reminder('task-1')], true);
  expect(cancelled()).toEqual(['task-1', 'task-2', 'class-3']);
  expect(scheduled()).toEqual(['task-1']);
});

it('does nothing without permission', async () => {
  api.getPermissionsAsync.mockResolvedValue({ granted: false } as Notifications.NotificationPermissionsStatus);
  await syncReminders([reminder('task-1')]);
  expect(cancelled()).toEqual([]);
  expect(scheduled()).toEqual([]);
});

it('creates the Android channel before booking, even if permission was already given', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  await syncReminders([reminder('task-4')]);
  os.restore();
  expect(api.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
  expect(api.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(
    api.scheduleNotificationAsync.mock.invocationCallOrder[0],
  );
});
