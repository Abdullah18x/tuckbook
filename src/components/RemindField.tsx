import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Problem, Section } from '@/components/Form';
import type { RemindState, RemindUnit } from '@/planner/remindState';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, noOutline, type Pastel } from '@/theme/tokens';

const unitOptions: { value: RemindUnit; label: string }[] = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' },
];

type Props = {
  /** Preset minutes, in the order to show them. */
  presets: readonly number[];
  /** What the reminder is for, such as 'task'. */
  noun: string;
  value: RemindState;
  onChange: (change: Partial<RemindState>) => void;
  color?: Pastel;
  error?: string;
};

function presetLabel(minutes: number) {
  if (minutes === 0) return 'At the time';
  return minutes === 60 ? '1 hour before' : `${minutes} min before`;
}

/** Spells out a usable custom reminder, such as '1 hour before the task.' */
function describeLead({ remindAmount, remindUnit }: RemindState, noun: string): string | null {
  const amount = Number(remindAmount);
  if (!Number.isInteger(amount) || amount < 1) return null;
  return `${amount} ${amount === 1 ? remindUnit.slice(0, -1) : remindUnit} before the ${noun}.`;
}

export function RemindField({ presets, noun, value, onChange, color, error }: Props) {
  const { colors } = useTheme();
  const custom = value.remind === 'custom';
  const lead = custom ? describeLead(value, noun) : null;
  return (
    <Section title="Remind me">
      <ChoiceChips
        label="Remind me"
        color={color}
        options={[
          ...presets.map((minutes) => ({ value: String(minutes), label: presetLabel(minutes) })),
          { value: 'off', label: 'Off' },
          { value: 'custom', label: 'Custom' },
        ]}
        value={value.remind}
        onChange={(remind) => onChange({ remind })}
      />
      {custom ? (
        <View style={[styles.custom, { backgroundColor: colors.card }]}>
          <TextInput
            accessibilityLabel="How long before"
            inputMode="numeric"
            maxLength={5}
            onChangeText={(remindAmount) => onChange({ remindAmount })}
            selectTextOnFocus
            style={[noOutline, styles.amount, { color: colors.ink, backgroundColor: colors.accentSoft }]}
            value={value.remindAmount}
          />
          <ChoiceChips
            label="Unit"
            color={color}
            options={unitOptions}
            value={value.remindUnit}
            onChange={(remindUnit) => onChange({ remindUnit })}
          />
        </View>
      ) : null}
      {lead ? <AppText variant="caption">{lead}</AppText> : null}
      <Problem text={error} />
    </Section>
  );
}

const styles = StyleSheet.create({
  custom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 8, borderRadius: 24 },
  amount: { width: 64, height: 44, borderRadius: 16, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 18 },
});
