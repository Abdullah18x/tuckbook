import { Pressable, StyleSheet, View } from 'react-native';

import { hourRange, placeSideBySide, toMinutes } from '@/classes/layout';
import { AppText } from '@/components/AppText';
import { formatHour } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';
import type { Pastel } from '@/theme/tokens';

export type GridItem = {
  id: string;
  title: string;
  detail: string;
  time: string;
  /** Leave out for something without a length, such as a task. */
  endTime?: string;
  /** Leave out for a plain card. */
  color?: Pastel;
  /** Read aloud in place of the short text. */
  label: string;
  onPress: () => void;
};

const HOUR = 72;
const MINUTE = HOUR / 60;
/** The shortest block that still fits a line of text. */
const SHORTEST = 30;
const LAST_START = 24 * 60 - SHORTEST;

/** A day drawn to scale, with a line at the current time when `now` is given. */
export function DayGrid({ items, now }: { items: GridItem[]; now?: string }) {
  const { colors } = useTheme();
  const placed = placeSideBySide(
    items.map((item) => {
      const start = Math.min(toMinutes(item.time), LAST_START);
      const end = item.endTime ? toMinutes(item.endTime) : 0;
      return { ...item, start, end: Math.max(end, start + SHORTEST) };
    }),
  );
  const { first, last } = hourRange(placed);
  const top = (minutes: number) => (minutes - first * 60) * MINUTE;
  const nowAt = now ? toMinutes(now) : -1;

  return (
    <View style={{ height: (last - first) * HOUR + 18 }}>
      {Array.from({ length: last - first + 1 }, (_, index) => (
        <View key={index} style={[styles.hour, { top: index * HOUR }]} importantForAccessibility="no-hide-descendants">
          <AppText variant="caption" maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.hourText}>
            {formatHour(first + index)}
          </AppText>
          <View style={[styles.line, { backgroundColor: colors.line }]} />
        </View>
      ))}
      <View style={styles.blocks}>
        {placed.map((item) => {
          const height = (item.end - item.start) * MINUTE - 3;
          const roomy = height >= 56;
          const ink = item.color ? colors.onPastel : colors.ink;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={item.onPress}
              style={[
                styles.block,
                roomy ? styles.roomy : styles.tight,
                {
                  top: top(item.start) + 1,
                  height,
                  left: `${(item.column / item.columns) * 100}%`,
                  width: `${100 / item.columns}%`,
                },
              ]}>
              <View
                style={[
                  StyleSheet.absoluteFill,
                  styles.fill,
                  { backgroundColor: item.color ? colors[item.color] : colors.card, borderColor: colors.line },
                  item.color ? null : styles.outlined,
                ]}
              />
              <AppText variant="label" maxFontSizeMultiplier={1.2} numberOfLines={1} color={ink} style={styles.title}>
                {item.title}
              </AppText>
              <AppText
                variant="caption"
                maxFontSizeMultiplier={1.2}
                numberOfLines={1}
                color={item.color ? colors.onPastel : colors.grey}
                style={roomy ? null : styles.side}>
                {item.detail}
              </AppText>
            </Pressable>
          );
        })}
        {nowAt >= first * 60 && nowAt <= last * 60 ? (
          <View pointerEvents="none" style={[styles.now, { top: top(nowAt), backgroundColor: colors.danger }]} />
        ) : null}
      </View>
    </View>
  );
}

const GUTTER = 58;

const styles = StyleSheet.create({
  hour: { position: 'absolute', left: 0, right: 0, height: 18, flexDirection: 'row', alignItems: 'center' },
  hourText: { width: GUTTER, fontSize: 13 },
  line: { flex: 1, height: 1 },
  blocks: { position: 'absolute', top: 9, left: GUTTER, right: 0, bottom: 9 },
  block: { position: 'absolute', overflow: 'hidden' },
  fill: { borderRadius: 14, marginRight: 3 },
  outlined: { borderWidth: 1 },
  roomy: { paddingLeft: 14, paddingRight: 14, paddingTop: 10, gap: 2 },
  tight: { paddingLeft: 12, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flexShrink: 1 },
  side: { marginLeft: 'auto' },
  now: { position: 'absolute', left: -6, right: 0, height: 2, borderRadius: 1 },
});
