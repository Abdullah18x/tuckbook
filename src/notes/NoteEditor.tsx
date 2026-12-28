import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { FormActions, Problem, Section } from '@/components/Form';
import { Icon } from '@/components/Icon';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { BoldFont } from '@/notes/BoldFont';
import { type Editor, FormatBar, type Formats, NoteText } from '@/notes/NoteText';
import { isBlank, type Note, type NoteGroup, noteGroups, type NoteInput, sameNote } from '@/notes/notes';
import { usePlanner } from '@/planner/PlannerProvider';
import { relativeDay, toDateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline } from '@/theme/tokens';

type Props = {
  /** Leave out for a new note. */
  note?: Note;
  group: NoteGroup;
  onClose: () => void;
};

/** Saves when the student leaves, however they leave, so writing is never lost. */
export function NoteEditor({ note, group, onClose }: Props) {
  const { colors } = useTheme();
  const { today, saveNote, trashNote } = usePlanner();
  const [draft, setDraft] = useState<NoteInput>(() =>
    note
      ? { title: note.title, html: note.html, group: note.group, pinned: note.pinned }
      : { title: '', html: '', group, pinned: false },
  );
  const [submitted, setSubmitted] = useState(false);
  const editor: Editor = useRef(null);
  const [formats, setFormats] = useState<Formats>(null);
  const progress = useRef({
    id: note?.id,
    /** What is in the database. */
    stored: draft,
    /** The latest version sent to be saved. Goes back to `stored` if that fails. */
    sent: draft,
    deleted: false,
    /** Saves run one after another, so a new note is only added once. Never fails. */
    last: Promise.resolve(),
  });
  const change = (next: Partial<NoteInput>) => setDraft((current) => ({ ...current, ...next }));
  const blank = isBlank(draft);

  const save = (): Promise<void> => {
    const state = progress.current;
    if (state.deleted || blank || sameNote(draft, state.sent)) return state.last;
    state.sent = draft;
    const job = state.last.then(async () => {
      state.id = await saveNote(draft, state.id);
      state.stored = draft;
    });
    state.last = job.catch(() => {
      if (state.sent === draft) state.sent = state.stored;
    });
    return job;
  };

  const saveQuietly = useEffectEvent(() => {
    save().catch(() => {});
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') saveQuietly();
    });
    return () => {
      subscription.remove();
      saveQuietly();
    };
  }, []);

  /** Fails unless the latest words are stored. An emptied note keeps its last saved version. */
  const saveForSure = async () => {
    await save();
    // Also covers a save that was already running and then failed.
    if (!blank && !sameNote(draft, progress.current.stored)) throw new Error('The note was not saved');
  };
  const saveAndClose = async () => {
    await saveForSure();
    onClose();
  };
  const onSave = () => {
    setSubmitted(true);
    return blank ? undefined : saveAndClose();
  };
  const onDelete = async () => {
    const state = progress.current;
    // Keeps the latest words, in case the note is restored.
    await saveForSure();
    state.deleted = true;
    try {
      if (state.id !== undefined) await trashNote(state.id);
    } catch (error) {
      state.deleted = false;
      throw error;
    }
    onClose();
  };

  return (
    <Screen
      title={note ? 'Note' : 'New note'}
      left={<RoundButton icon="back" label="Back" onPress={onClose} />}
      toolbar={<FormatBar editor={editor} formats={formats} />}
      right={
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Pin to the top"
          aria-checked={draft.pinned}
          onPress={() => change({ pinned: !draft.pinned })}
          style={[
            styles.pin,
            { backgroundColor: draft.pinned ? colors.butter : colors.card, boxShadow: colors.buttonShadow },
          ]}>
          <Icon name="pin" size={20} color={draft.pinned ? colors.onPastel : colors.ink} />
          <AppText variant="label" color={draft.pinned ? colors.onPastel : colors.ink}>
            {draft.pinned ? 'Pinned' : 'Pin'}
          </AppText>
        </Pressable>
      }>
      <View style={[styles.page, { backgroundColor: colors.card }]}>
        <TextInput
          accessibilityLabel="Title"
          maxLength={120}
          multiline
          submitBehavior="blurAndSubmit"
          onChangeText={(title) => change({ title })}
          placeholder="Title"
          placeholderTextColor={colors.grey}
          style={[noOutline, styles.title, { color: colors.ink }]}
          value={draft.title}
        />
        <BoldFont />
        <NoteText
          editor={editor}
          initial={draft.html}
          autoFocus={!note}
          onChange={(html) => change({ html })}
          onFormats={setFormats}
        />
        <AppText variant="caption" style={styles.caption}>
          {note
            ? `Edited ${relativeDay(toDateKey(new Date(note.updatedAt)), today).toLowerCase()}`
            : 'Saves by itself when you leave'}
        </AppText>
      </View>
      <Problem text={submitted && blank ? 'Write something first.' : undefined} />
      <Section title="Group">
        <ChoiceChips
          label="Group"
          color="butter"
          options={noteGroups}
          value={draft.group}
          onChange={(value) => change({ group: value })}
        />
      </Section>
      <FormActions
        saveLabel="Save note"
        onSave={onSave}
        deleteLabel="Delete note"
        onDelete={note ? onDelete : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pin: { height: 48, borderRadius: 24, paddingLeft: 13, paddingRight: 17, flexDirection: 'row', alignItems: 'center', gap: 6 },
  caption: { marginTop: 'auto' },
  page: { flexGrow: 1, borderRadius: 26, padding: 20, gap: 8 },
  title: { minHeight: 40, padding: 0, fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8 },
});
