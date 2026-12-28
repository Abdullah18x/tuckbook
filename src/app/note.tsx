import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { NoteEditor } from '@/notes/NoteEditor';
import { noteGroups } from '@/notes/notes';
import { usePlanner } from '@/planner/PlannerProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/notes'));

export default function NoteScreen() {
  const { id, group } = useLocalSearchParams<{ id?: string; group?: string }>();
  const { notes } = usePlanner();
  // Read once: the note leaves the list while this screen is closing after a delete.
  const [note] = useState(() => notes.find((item) => String(item.id) === id));

  if (id !== undefined && !note) {
    return (
      <Screen title="Note" left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
        <AppText>This note is no longer here.</AppText>
      </Screen>
    );
  }
  return (
    <NoteEditor
      note={note}
      group={noteGroups.find(({ value }) => value === group)?.value ?? 'study'}
      onClose={goBack}
    />
  );
}
