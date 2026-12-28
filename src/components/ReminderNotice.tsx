import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { usePlanner } from '@/planner/PlannerProvider';
import { useTheme } from '@/theme/ThemeProvider';

/** Explains why reminders may not arrive, with a way to fix it. Shows nothing if all is well. */
export function ReminderNotice() {
  const { colors } = useTheme();
  const { reminderAccess, reminderError, allowReminders, allowExactReminders } = usePlanner();
  const [failed, setFailed] = useState(false);

  const turnOn = async () => {
    // Once refused, phones stop asking, and only their settings can change it.
    if (!(await allowReminders())) await Linking.openSettings();
  };
  const notice = reminderError
    ? { text: 'Your reminders could not be set. Everything you added is saved.', label: 'Try again', action: allowReminders }
    : reminderAccess === 'off'
      ? { text: 'Notifications are off, so reminders will not go off.', label: 'Turn on', action: turnOn }
      : reminderAccess === 'approximate'
        ? {
            text: 'Your phone may deliver reminders a little late.',
            label: 'Allow exact times',
            action: allowExactReminders,
          }
        : null;
  if (!notice) return null;

  return (
    <View style={[styles.card, { backgroundColor: colors.accentSoft }]}>
      <AppText>{notice.text}</AppText>
      <Button
        label={notice.label}
        kind="plain"
        onPress={() => {
          setFailed(false);
          Promise.resolve(notice.action()).catch(() => setFailed(true));
        }}
      />
      {failed ? (
        <AppText variant="caption" accessibilityRole="alert">
          That did not work. You can change this in your phone’s settings.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16, gap: 10 },
});
