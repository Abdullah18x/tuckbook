import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PickerField, Popup } from '@/components/PickerField';
import { RoundButton } from '@/components/RoundButton';
import { formatTime, usesTwelveHours } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import type { Pastel } from '@/theme/tokens';

type Props = {
  label: string;
  /** 'HH:MM', 24-hour. */
  value: string;
  onChange: (value: string) => void;
  color?: Pastel;
  /** Titles the pop-up and is read aloud, such as 'Monday, starts'. */
  name?: string;
  /** Use 'ground' on top of a card. */
  tone?: 'card' | 'ground';
};

export function TimeField({ label, value, onChange, color = 'lavender', name = label, tone }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField label={label} name={name} tone={tone} value={formatTime(value)} onPress={() => setOpen(true)} />
      {open ? (
        <ClockPopup
          title={name}
          value={value}
          color={color}
          onClose={() => setOpen(false)}
          onDone={(time) => {
            setOpen(false);
            onChange(time);
          }}
        />
      ) : null}
    </>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');
const twelve = Array.from({ length: 12 }, (_, index) => index);

type ClockPopupProps = {
  title: string;
  value: string;
  color: Pastel;
  onClose: () => void;
  onDone: (time: string) => void;
};

function ClockPopup({ title, value, color, onClose, onDone }: ClockPopupProps) {
  const { colors } = useTheme();
  const [hour, setHour] = useState(() => Number(value.slice(0, 2)));
  const [minute, setMinute] = useState(() => Number(value.slice(3)));
  const [part, setPart] = useState<'hour' | 'minute'>('hour');
  const twelveHours = usesTwelveHours();
  const afternoon = hour >= 12;

  const pickHour = (next: number) => {
    setHour(next);
    setPart('minute');
  };
  const pickMinute = (next: number) => {
    setMinute(next);
    setPart('minute');
  };
  const shownHour = twelveHours ? String(hour % 12 || 12) : pad(hour);

  // Index 0 sits at the top of the clock.
  const outer: Mark[] = twelve.map((index) => {
    if (part === 'minute') {
      const minutes = index * 5;
      return { index, text: pad(minutes), label: `${minutes} minutes`, selected: minute === minutes, onPress: () => pickMinute(minutes) };
    }
    const value24 = twelveHours ? index + (afternoon ? 12 : 0) : index || 12;
    const text = String(index || 12);
    return { index, text, label: `${text} o’clock`, selected: hour === value24, onPress: () => pickHour(value24) };
  });
  // On a 24-hour clock, 13 to 23 and midnight sit on an inner ring.
  const inner: Mark[] =
    part === 'hour' && !twelveHours
      ? twelve.map((index) => {
          const value24 = index ? index + 12 : 0;
          return { index, text: pad(value24), label: `${pad(value24)} o’clock`, selected: hour === value24, onPress: () => pickHour(value24) };
        })
      : [];
  const onInner = inner.some((mark) => mark.selected);
  const turn = part === 'hour' ? (hour % 12) / 12 : minute / 60;
  const hand = position(turn, onInner ? INNER : OUTER);

  return (
    <Popup title={title} onClose={onClose}>
      <View style={styles.readout}>
        <Digits text={shownHour} label={`Hour, ${shownHour}`} active={part === 'hour'} color={color} onPress={() => setPart('hour')} />
        <AppText variant="hero">:</AppText>
        <Digits text={pad(minute)} label={`Minutes, ${pad(minute)}`} active={part === 'minute'} color={color} onPress={() => setPart('minute')} />
        {twelveHours ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Morning or afternoon" style={styles.halves}>
            {(['AM', 'PM'] as const).map((half) => {
              const selected = (half === 'PM') === afternoon;
              return (
                <Pressable
                  key={half}
                  accessibilityRole="radio"
                  aria-checked={selected}
                  onPress={() => setHour((hour % 12) + (half === 'PM' ? 12 : 0))}
                  style={[styles.half, { backgroundColor: selected ? colors[color] : colors.ground }]}>
                  <AppText variant="label" maxFontSizeMultiplier={1.2} color={selected ? colors.onPastel : colors.ink}>
                    {half}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={[styles.face, { backgroundColor: colors.ground }]}>
        <Svg width={FACE} height={FACE} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Line x1={FACE / 2} y1={FACE / 2} x2={hand.x} y2={hand.y} stroke={colors[color]} strokeWidth={3} />
          <Circle cx={FACE / 2} cy={FACE / 2} r={5} fill={colors[color]} />
          <Circle cx={hand.x} cy={hand.y} r={onInner ? 17 : 22} fill={colors[color]} />
        </Svg>
        {[...outer, ...inner].map((mark, order) => (
          <ClockMark key={`${part}-${order}`} mark={mark} inner={order >= 12} />
        ))}
      </View>

      <View style={styles.fine}>
        <RoundButton icon="minus" label="One minute earlier" tone="ground" onPress={() => pickMinute((minute + 59) % 60)} />
        <AppText variant="caption">Adjust by one minute</AppText>
        <RoundButton icon="plus" label="One minute later" tone="ground" onPress={() => pickMinute((minute + 1) % 60)} />
      </View>

      <View style={styles.actions}>
        <View>
          <Button label="Cancel" kind="plain" tone="ground" onPress={onClose} />
        </View>
        <View style={styles.done}>
          <Button label="Done" onPress={() => onDone(`${pad(hour)}:${pad(minute)}`)} />
        </View>
      </View>
    </Popup>
  );
}

type Mark = { index: number; text: string; label: string; selected: boolean; onPress: () => void };

function ClockMark({ mark, inner }: { mark: Mark; inner: boolean }) {
  const { colors } = useTheme();
  const { x, y } = position(mark.index / 12, inner ? INNER : OUTER);
  const size = inner ? 34 : 44;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={mark.label}
      aria-selected={mark.selected}
      onPress={mark.onPress}
      style={[styles.mark, { width: size, height: size, left: x - size / 2, top: y - size / 2 }]}>
      <AppText
        variant={inner ? 'caption' : 'label'}
        maxFontSizeMultiplier={1.2}
        color={mark.selected ? colors.onPastel : colors.ink}>
        {mark.text}
      </AppText>
    </Pressable>
  );
}

type DigitsProps = { text: string; label: string; active: boolean; color: Pastel; onPress: () => void };

function Digits({ text, label, active, color, onPress }: DigitsProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={active}
      onPress={onPress}
      style={[styles.digits, { backgroundColor: active ? colors[color] : colors.ground }]}>
      <AppText variant="hero" maxFontSizeMultiplier={1.2} color={active ? colors.onPastel : colors.ink}>
        {text}
      </AppText>
    </Pressable>
  );
}

const FACE = 256;
const OUTER = 102;
const INNER = 64;

/** A point on the clock, where 0 is the top and 0.25 is a quarter turn clockwise. */
function position(turn: number, radius: number) {
  const angle = turn * 2 * Math.PI;
  return { x: FACE / 2 + radius * Math.sin(angle), y: FACE / 2 - radius * Math.cos(angle) };
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  digits: { width: 76, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  halves: { marginLeft: 4, gap: 4 },
  half: { width: 56, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, alignSelf: 'center' },
  mark: { position: 'absolute', borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  fine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  done: { flex: 1 },
});
