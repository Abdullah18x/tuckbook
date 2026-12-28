import { type RefObject, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import {
  EnrichedTextInput,
  type EnrichedTextInputInstance,
  type HtmlStyle,
  type OnChangeStateEvent,
} from 'react-native-enriched-html';

import { AppText } from '@/components/AppText';
import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export type Editor = RefObject<EnrichedTextInputInstance | null>;
export type Formats = OnChangeStateEvent | null;

type NoteTextProps = {
  editor: Editor;
  /** Only read once. After that the editor keeps its own copy. */
  initial: string;
  autoFocus: boolean;
  onChange: (html: string) => void;
  onFormats: (formats: Formats) => void;
};

/** The body of a note, with formatting. */
export function NoteText({ editor, initial, autoFocus, onChange, onFormats }: NoteTextProps) {
  const { colors } = useTheme();
  const [defaultValue] = useState(initial);
  const htmlStyle = useMemo(
    (): HtmlStyle => ({
      h2: { fontSize: 22, bold: true },
      ul: { bulletColor: colors.ink, bulletSize: 6, marginLeft: 6, gapWidth: 12 },
      ol: { markerColor: colors.ink, marginLeft: 6, gapWidth: 10 },
      ulCheckbox: { boxColor: colors.accent, boxSize: 20, marginLeft: 0, gapWidth: 12 },
    }),
    [colors],
  );
  return (
    <EnrichedTextInput
      ref={editor}
      accessibilityLabel="Note"
      autoFocus={autoFocus}
      cursorColor={colors.accent}
      defaultValue={defaultValue}
      htmlStyle={htmlStyle}
      // Notes have no mentions, and links would have nowhere to open.
      linkRegex={null}
      mentionIndicators={[]}
      onChangeHtml={(event) => onChange(event.nativeEvent.value)}
      onChangeState={(event) => onFormats(event.nativeEvent)}
      placeholder="Start writing"
      placeholderTextColor={colors.grey}
      scrollEnabled={false}
      selectionColor={colors.lavender}
      style={{ ...styles.text, color: colors.ink }}
    />
  );
}

type Tool = {
  format: 'bold' | 'italic' | 'underline' | 'strikeThrough' | 'h2' | 'unorderedList' | 'orderedList' | 'checkboxList';
  label: string;
  /** A letter in its own style, or an icon. */
  mark: { letter: string; style?: object } | { icon: IconName };
  toggle: (editor: EnrichedTextInputInstance) => void;
};

const tools: Tool[] = [
  { format: 'bold', label: 'Bold', mark: { letter: 'B' }, toggle: (editor) => editor.toggleBold() },
  {
    format: 'italic',
    label: 'Italic',
    mark: { letter: 'I', style: { fontStyle: 'italic' } },
    toggle: (editor) => editor.toggleItalic(),
  },
  {
    format: 'underline',
    label: 'Underline',
    mark: { letter: 'U', style: { textDecorationLine: 'underline' } },
    toggle: (editor) => editor.toggleUnderline(),
  },
  {
    format: 'strikeThrough',
    label: 'Strikethrough',
    mark: { letter: 'S', style: { textDecorationLine: 'line-through' } },
    toggle: (editor) => editor.toggleStrikeThrough(),
  },
  { format: 'h2', label: 'Heading', mark: { icon: 'heading' }, toggle: (editor) => editor.toggleH2() },
  {
    format: 'unorderedList',
    label: 'Bulleted list',
    mark: { icon: 'bullets' },
    toggle: (editor) => editor.toggleUnorderedList(),
  },
  {
    format: 'orderedList',
    label: 'Numbered list',
    mark: { icon: 'numbers' },
    toggle: (editor) => editor.toggleOrderedList(),
  },
  {
    format: 'checkboxList',
    label: 'Checklist',
    mark: { icon: 'checklist' },
    toggle: (editor) => editor.toggleCheckboxList(false),
  },
];

/** The formatting buttons, shown above the note. */
export function FormatBar({ editor, formats }: { editor: Editor; formats: Formats }) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      accessibilityLabel="Formatting"
      keyboardShouldPersistTaps="always"
      showsHorizontalScrollIndicator={false}
      style={[styles.bar, { backgroundColor: colors.card, boxShadow: colors.buttonShadow }]}
      contentContainerStyle={styles.tools}>
      {tools.map(({ format, label, mark, toggle }) => {
        const active = formats?.[format].isActive ?? false;
        const blocked = formats?.[format].isBlocking ?? false;
        const color = active ? colors.onPastel : colors.ink;
        return (
          <Pressable
            key={format}
            accessibilityRole="switch"
            accessibilityLabel={label}
            aria-checked={active}
            aria-disabled={blocked}
            disabled={blocked}
            onPress={() => {
              if (editor.current) toggle(editor.current);
            }}
            style={[styles.tool, { backgroundColor: active ? colors.butter : undefined, opacity: blocked ? 0.4 : 1 }]}>
            {'icon' in mark ? (
              <Icon name={mark.icon} color={color} />
            ) : (
              <AppText variant="heading" color={color} maxFontSizeMultiplier={1.2} style={mark.style}>
                {mark.letter}
              </AppText>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  text: { minHeight: 220, fontFamily: fonts.regular, fontSize: 17, lineHeight: 27 },
  bar: { flexGrow: 0, borderRadius: 22 },
  tools: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 4 },
  tool: { width: 40, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
