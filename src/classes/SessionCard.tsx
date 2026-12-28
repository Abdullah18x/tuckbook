import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { endsTooEarly, withStart } from '@/classes/formState';
import type { ClassSession } from '@/classes/schedule';
import { AppText } from '@/components/AppText';
import { Problem } from '@/components/Form';
import { RoundButton } from '@/components/RoundButton';
import { TimeField } from '@/components/TimeField';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline } from '@/theme/tokens';

type Props = {
  /** The day, such as 'Monday' or 'Wed, 2 Dec'. */
  title: string;
  session: ClassSession;
  showProblems: boolean;
  onChange: (session: ClassSession) => void;
  onRemove: () => void;
};

/** The time and notes for one day of a routine. The notes are stored as `room`, their first use. */
export function SessionCard({ title, session, showProblems, onChange, onRemove }: Props) {
  const { colors } = useTheme();
  // Phones grow the box by themselves, but browsers need its height set.
  const [notesHeight, setNotesHeight] = useState(0);
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.header}>
        <AppText variant="heading" style={styles.title}>
          {title}
        </AppText>
        <RoundButton icon="close" label={`Remove ${title}`} tone="ground" onPress={onRemove} />
      </View>
      <View style={styles.times}>
        <TimeField
          label="Starts"
          name={`${title}, starts`}
          tone="ground"
          color="sky"
          value={session.time}
          onChange={(time) => onChange(withStart(session, time))}
        />
        <TimeField
          label="Ends"
          name={`${title}, ends`}
          tone="ground"
          color="sky"
          value={session.endTime}
          onChange={(endTime) => onChange({ ...session, endTime })}
        />
      </View>
      <TextInput
        accessibilityLabel={`${title}, notes, optional`}
        maxLength={120}
        multiline
        submitBehavior="blurAndSubmit"
        onContentSizeChange={({ nativeEvent }) => setNotesHeight(nativeEvent.contentSize.height)}
        onChangeText={(room) => onChange({ ...session, room })}
        placeholder="Notes (optional)"
        placeholderTextColor={colors.grey}
        style={[noOutline, styles.notes, { color: colors.ink, backgroundColor: colors.ground, minHeight: Math.max(50, notesHeight) }]}
        value={session.room}
      />
      <Problem
        text={showProblems && endsTooEarly(session) ? 'The end needs to be later than the start.' : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 14, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 6 },
  title: { flex: 1 },
  times: { flexDirection: 'row', gap: 10 },
  notes: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14, fontFamily: fonts.semibold, fontSize: 16 },
});
