import { type ReactNode, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline, type Pastel } from '@/theme/tokens';

const NAME_LIMIT = 120;

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

export function Problem({ text }: { text?: string }) {
  const { colors } = useTheme();
  if (!text) return null;
  return (
    <AppText variant="label" accessibilityRole="alert" color={colors.danger}>
      {text}
    </AppText>
  );
}

type NameFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  color: Pastel;
  autoFocus: boolean;
  error?: string;
};

/** The large name field at the top of a form. */
export function NameField({ label, placeholder, value, onChange, color, autoFocus, error }: NameFieldProps) {
  const { colors } = useTheme();
  return (
    <>
      <View style={[styles.hero, { backgroundColor: colors[color] }]}>
        <AppText variant="caption" color={colors.onPastel}>
          {label}
        </AppText>
        <TextInput
          accessibilityLabel={label}
          autoFocus={autoFocus}
          maxLength={NAME_LIMIT}
          multiline
          submitBehavior="blurAndSubmit"
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor="#4A4468"
          selectionColor={colors.onPastel}
          style={[noOutline, styles.name, { color: colors.onPastel }]}
          value={value}
        />
      </View>
      <Problem text={error} />
    </>
  );
}

type FormActionsProps = {
  saveLabel: string;
  /** Returns nothing when the form still has mistakes. */
  onSave: () => Promise<void> | undefined;
  deleteLabel: string;
  /** Asked before deleting. Leave out when deleting can be undone. */
  deleteQuestion?: string;
  /** Leave out for something that has not been saved yet. */
  onDelete?: () => Promise<void>;
};

/** Save and delete. */
export function FormActions({ saveLabel, onSave, deleteLabel, deleteQuestion, onDelete }: FormActionsProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const run = async (action: () => Promise<void> | undefined) => {
    const pending = action();
    if (!pending) return;
    setBusy(true);
    setFailed(false);
    try {
      await pending;
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <View style={styles.actions}>
      <Problem text={failed ? 'That could not be saved. Please try again.' : undefined} />
      <Button label={saveLabel} onPress={() => run(onSave)} disabled={busy} />
      {onDelete && !confirming ? (
        <Button
          label={deleteLabel}
          kind="danger"
          size="large"
          onPress={() => (deleteQuestion ? setConfirming(true) : run(onDelete))}
          disabled={busy}
        />
      ) : null}
      {onDelete && confirming ? (
        <View style={styles.section}>
          <AppText>{deleteQuestion} This cannot be undone.</AppText>
          <View style={styles.pair}>
            <Button label="Delete" kind="danger" onPress={() => run(onDelete)} disabled={busy} />
            <Button label="Keep it" kind="plain" onPress={() => setConfirming(false)} disabled={busy} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 26, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 4 },
  name: { minHeight: 48, padding: 0, fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8 },
  pair: { flexDirection: 'row', gap: 12 },
  section: { gap: 10 },
  actions: { marginTop: 'auto', paddingTop: 8, gap: 12 },
});
