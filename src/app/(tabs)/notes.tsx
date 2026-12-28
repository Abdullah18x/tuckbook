import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Problem } from '@/components/Form';
import { HeroCard } from '@/components/HeroCard';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { Glide } from '@/motion/Glide';
import { SwipeToDelete } from '@/notes/SwipeToDelete';
import { findNotes, groupLabel, type Note, type NoteGroup, noteGroups, preview } from '@/notes/notes';
import { usePlanner } from '@/planner/PlannerProvider';
import { relativeDay, toDateKey } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline } from '@/theme/tokens';

const filters = [{ value: 'all' as const, label: 'All' }, ...noteGroups];

export default function NotesScreen() {
  const { colors } = useTheme();
  const { notes, trash, trashNote } = usePlanner();
  const [failed, setFailed] = useState(false);
  const [group, setGroup] = useState<NoteGroup | 'all'>('all');
  /** Null while the search field is closed. */
  const [search, setSearch] = useState<string | null>(null);
  const found = findNotes(notes, group, search ?? '');
  const add = () => router.push({ pathname: '/note', params: group === 'all' ? {} : { group } });

  const remove = async (id: number) => {
    try {
      await trashNote(id);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Screen
      hasTabBar
      title="Notes"
      subtitle={notes.length > 0 ? `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}` : undefined}
      right={
        <View style={styles.buttons}>
          {notes.length > 0 ? (
            <RoundButton
              icon={search === null ? 'search' : 'close'}
              label={search === null ? 'Search notes' : 'Close search'}
              onPress={() => setSearch(search === null ? '' : null)}
            />
          ) : null}
          {trash.length > 0 ? (
            <RoundButton icon="trash" label="Trash" onPress={() => router.push('/trash')} />
          ) : null}
          <RoundButton icon="plus" label="New note" filled onPress={add} />
        </View>
      }>
      <Problem text={failed ? 'That note could not be deleted. Please try again.' : undefined} />
      {notes.length === 0 ? (
        <HeroCard color="butter" title="No notes yet" body="Tap the plus button to write one." />
      ) : (
        <>
          {search === null ? null : (
            <TextInput
              accessibilityLabel="Search notes"
              autoFocus
              onChangeText={setSearch}
              placeholder="Search notes"
              placeholderTextColor={colors.grey}
              returnKeyType="search"
              style={[noOutline, styles.search, { backgroundColor: colors.card, color: colors.ink }]}
              value={search}
            />
          )}
          <ChoiceChips label="Show group" color="butter" options={filters} value={group} onChange={setGroup} />
          {found.length === 0 ? (
            <AppText variant="caption">{search ? 'No notes match that search.' : 'No notes in this group.'}</AppText>
          ) : null}
          {found.map((note) => (
            <Glide key={note.id}>
              <NoteCard note={note} onDelete={() => remove(note.id)} />
            </Glide>
          ))}
        </>
      )}
    </Screen>
  );
}

function NoteCard({ note, onDelete }: { note: Note; onDelete: () => void }) {
  const { colors } = useTheme();
  const { today } = usePlanner();
  const { title, body } = preview(note);
  // Browsers count letting go after a swipe as a press, which would open the note.
  const pressedAt = useRef<number | null>(null);
  const ink = note.pinned ? colors.onPastel : colors.ink;
  const tags = [
    note.pinned ? 'Pinned' : relativeDay(toDateKey(new Date(note.updatedAt)), today),
    groupLabel(note.group),
  ];
  return (
    <SwipeToDelete name={title} onDelete={onDelete}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${title}, ${tags.join(', ')}`}
        // Swiping is hard with a screen reader, so it offers the same thing in its menu.
        accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
        onAccessibilityAction={onDelete}
        // Unlike onPressIn, this runs at once, so quick swipes are noticed too.
        onStartShouldSetResponderCapture={({ nativeEvent }) => {
          pressedAt.current = nativeEvent.pageX;
          return false;
        }}
        onPress={({ nativeEvent }) => {
          const swiped = pressedAt.current !== null && Math.abs(nativeEvent.pageX - pressedAt.current) > 10;
          pressedAt.current = null;
          if (!swiped) router.push({ pathname: '/note', params: { id: String(note.id) } });
        }}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: note.pinned ? colors.butter : colors.card, opacity: pressed ? 0.6 : 1 },
        ]}>
        <AppText variant="heading" color={ink} numberOfLines={2} style={styles.title}>
          {title}
        </AppText>
        {body ? (
          <AppText color={ink} numberOfLines={3}>
            {body}
          </AppText>
        ) : null}
        <View style={styles.tags}>
          {tags.map((tag) => (
            <View key={tag} style={[styles.tag, { backgroundColor: note.pinned ? '#FFFFFF' : colors.ground }]}>
              <AppText variant="caption" color={ink} style={styles.tagText}>
                {tag}
              </AppText>
            </View>
          ))}
        </View>
      </Pressable>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8 },
  search: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20, fontFamily: fonts.regular, fontSize: 16 },
  card: { borderRadius: 22, paddingHorizontal: 18, paddingVertical: 16, gap: 4 },
  title: { fontSize: 19 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  tag: { borderRadius: 9, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { fontSize: 13, lineHeight: 17 },
});
