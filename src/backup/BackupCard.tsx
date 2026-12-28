import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Backup, BackupError, describeBackup, readBackup } from '@/backup/backup';
import { hasSeparateShare, pickBackupFile, saveBackupFile, shareBackupFile } from '@/backup/files';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { HeroCard } from '@/components/HeroCard';
import { usePlanner } from '@/planner/PlannerProvider';
import { formatDay, formatFullDay, toDateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

/** Saves everything to a file, and brings it back from one. */
export function BackupCard() {
  const { colors, reloadPreference } = useTheme();
  const { lastBackupOn, makeBackup, markBackedUp, restore } = usePlanner();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const [chosen, setChosen] = useState<Backup | null>(null);

  /** `action` returns what to tell the student, if anything. */
  const run = async (action: () => Promise<string | null>, problem: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      setMessage(text ? { text, problem: false } : null);
    } catch (error) {
      setMessage({ text: error instanceof BackupError ? error.message : problem, problem: true });
    } finally {
      setBusy(false);
    }
  };

  const makeFile = async () => {
    const backup = await makeBackup();
    const { createdAt } = backup;
    const time = new Date(createdAt).toTimeString().slice(0, 5).replace(':', '');
    return {
      name: `tuckbook-${toDateKey(new Date(createdAt))}-${time}.json`,
      text: JSON.stringify(backup),
    };
  };

  const save = () =>
    run(async () => {
      const { name, text } = await makeFile();
      if (!(await saveBackupFile(name, text))) return null;
      await markBackedUp();
      return `Saved as ${name}.`;
    }, 'The backup could not be saved. Please try again, or choose a different folder.');

  const share = () =>
    run(async () => {
      const { name, text } = await makeFile();
      await shareBackupFile(name, text);
      return null;
    }, 'The backup could not be shared. Please try again.');

  const choose = () =>
    run(async () => {
      setChosen(null);
      const text = await pickBackupFile();
      if (text !== null) setChosen(readBackup(text));
      return null;
    }, 'That file could not be opened. Please try again.');

  const replace = (backup: Backup) =>
    run(async () => {
      setChosen(null);
      await restore(backup);
      await reloadPreference();
      return 'Your backup is restored.';
    }, 'Your backup is restored, but the app needs to be closed and opened again to show it.');

  return (
    <>
      <HeroCard
        color="lavender"
        tag={lastBackupOn ? `Last backup ${formatDay(lastBackupOn)}` : undefined}
        title="Your data stays on this phone"
        body="Save a backup file somewhere safe, so you can restore it if you lose or change your phone.">
        <View style={styles.buttons}>
          <Button label="Save backup" kind="pastelDark" onPress={save} disabled={busy} />
          {hasSeparateShare ? (
            <Button label="Share" kind="pastelLight" onPress={share} disabled={busy} />
          ) : null}
          <Button label="Restore" kind="pastelLight" onPress={choose} disabled={busy} />
        </View>
      </HeroCard>
      {message ? (
        <AppText accessibilityRole="alert" color={message.problem ? colors.danger : colors.ink}>
          {message.text}
        </AppText>
      ) : null}
      {chosen ? (
        <View style={[styles.confirm, { backgroundColor: colors.card }]}>
          <AppText variant="heading">Replace everything on this phone?</AppText>
          <AppText>{`Backup from ${formatFullDay(toDateKey(new Date(chosen.createdAt)))}: ${describeBackup(chosen)}.`}</AppText>
          <AppText>What’s in the app now will be deleted. This cannot be undone.</AppText>
          <View style={styles.buttons}>
            <Button label="Replace everything" kind="danger" tone="ground" onPress={() => replace(chosen)} disabled={busy} />
            <Button label="Cancel" kind="plain" tone="ground" onPress={() => setChosen(null)} disabled={busy} />
          </View>
        </View>
      ) : null}
      <AppText variant="caption">Anyone who has the backup file can read it, so keep it somewhere private.</AppText>
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  confirm: { borderRadius: 26, padding: 18, gap: 8 },
});
