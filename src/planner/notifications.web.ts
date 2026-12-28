import type { Reminder } from '@/planner/reminders';
import type { ReminderAccess } from '@/planner/notifications';

/** The browser preview cannot book reminders. */
export const REMINDER_LIMIT = 0;
export const getReminderAccess = async (): Promise<ReminderAccess> => 'unsupported';
export const requestReminderAccess = async () => false;
export const requestExactReminders = async () => {};
export const syncReminders = async (_planned: Reminder[], _rebook = false) => {};
