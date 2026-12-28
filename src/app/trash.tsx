import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Problem } from '@/components/Form';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { type DeletedNote, preview } from '@/notes/notes';
import { usePlanner } from '@/planner/PlannerProvider';
import { relativeDay, toDateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/notes'));

export default function TrashScreen() {
  const { colors } = useTheme();
  const { trash, restoreNote, deleteNote, emptyTrash } = usePlanner();
  const [failed, setFailed] = useState(false);
  /** What is waiting for a second press: one note's id, or everything. */
  const [asking, setAsking] = useState<number | 'all' | null>(null);

  const run = async (action: Promise<void>) => {
    try {
      await action;
      setFailed(false);
      setAsking(null);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Screen
      title="Trash"
      subtitle={trash.length > 0 ? 'Kept until you clear them' : undefined}
      left={<RoundButton icon="back" label="Back" onPress={goBack} />}
      right={
        trash.length > 0 ? <Button label="Clear all" kind="danger" onPress={() => setAsking('all')} /> : undefined
      }>
      <Problem text={failed ? 'That change could not be saved. Please try again.' : undefined} />
      {trash.length === 0 ? <AppText>The trash is empty. Notes you delete show up here.</AppText> : null}
      {asking === 'all' && trash.length > 0 ? (
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Confirm
            question={trash.length === 1 ? 'Delete this note for good?' : `Delete all ${trash.length} notes for good?`}
            onYes={() => run(emptyTrash())}
            onNo={() => setAsking(null)}
          />
        </View>
      ) : null}
      {trash.map((note) => (
        <TrashedNote
          key={note.id}
          note={note}
          asking={asking === note.id}
          onAsk={() => setAsking(note.id)}
          onKeep={() => setAsking(null)}
          onRestore={() => run(restoreNote(note.id))}
          onDelete={() => run(deleteNote(note.id))}
        />
      ))}
    </Screen>
  );
}

type TrashedNoteProps = {
  note: DeletedNote;
  asking: boolean;
  onAsk: () => void;
  onKeep: () => void;
  onRestore: () => void;
  onDelete: () => void;
};

function TrashedNote({ note, asking, onAsk, onKeep, onRestore, onDelete }: TrashedNoteProps) {
  const { colors } = useTheme();
  const { today } = usePlanner();
  const { title, body } = preview(note);
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.row}>
        <View style={styles.words}>
          <AppText variant="heading" numberOfLines={2}>
            {title}
          </AppText>
          {body ? <AppText numberOfLines={2}>{body}</AppText> : null}
          <AppText variant="caption">
            {`Deleted ${relativeDay(toDateKey(new Date(note.deletedAt)), today).toLowerCase()}`}
          </AppText>
        </View>
        <RoundButton icon="restore" label={`Restore ${title}`} tone="ground" onPress={onRestore} />
        <RoundButton icon="trash" label={`Delete ${title} for good`} tone="ground" danger onPress={onAsk} />
      </View>
      {asking ? <Confirm question="Delete this note for good?" onYes={onDelete} onNo={onKeep} /> : null}
    </View>
  );
}

type ConfirmProps = { question: string; onYes: () => void; onNo: () => void };

function Confirm({ question, onYes, onNo }: ConfirmProps) {
  return (
    <View style={styles.confirm}>
      <AppText>{question} This cannot be undone.</AppText>
      <View style={styles.pair}>
        <Button label="Delete" kind="danger" tone="ground" onPress={onYes} />
        <Button label="Keep" kind="plain" tone="ground" onPress={onNo} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, paddingHorizontal: 18, paddingVertical: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flex: 1, gap: 4 },
  confirm: { gap: 4 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
});
