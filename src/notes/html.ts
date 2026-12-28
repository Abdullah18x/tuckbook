/**
 * The note editor reads and writes a small set of HTML. These helpers turn it into plain
 * text, for the list, search and older app versions, and plain text back into it.
 */

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, decimal, name) => {
    if (name) return entities[name.toLowerCase()] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Each line becomes a paragraph, in the same shape the editor writes. */
export function textToHtml(text: string): string {
  if (!text) return '';
  const lines = text.split('\n').map((line) => (line ? `<p>${escape(line)}</p>` : '<br>'));
  return `<html>\n${lines.join('\n')}\n</html>`;
}

const BLOCKS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li']);

/** One line per paragraph or list item, with bullets, numbers and ticks written out. */
export function htmlToText(html: string): string {
  const lines: string[] = [];
  const lists: { ordered: boolean; checkbox: boolean; count: number }[] = [];
  let line: string | null = null;
  const finish = () => {
    if (line !== null) lines.push(line);
    line = null;
  };

  for (const [token, closing, name, attributes] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>|[^<]+/gi)) {
    const tag = name?.toLowerCase();
    if (!tag) {
      // Line breaks between tags are only layout.
      if (line !== null || token.trim()) line = (line ?? '') + decode(token.replace(/\n/g, ' '));
    } else if (tag === 'ul' || tag === 'ol') {
      finish();
      if (closing) lists.pop();
      else lists.push({ ordered: tag === 'ol', checkbox: attributes.includes('checkbox'), count: 0 });
    } else if (tag === 'li' && !closing) {
      finish();
      const list = lists.at(-1);
      if (list) list.count += 1;
      line = list?.ordered
        ? `${list.count}. `
        : list?.checkbox
          ? /\schecked/.test(attributes)
            ? '☑ '
            : '☐ '
          : '• ';
    } else if (BLOCKS.has(tag)) {
      if (closing) finish();
      // A paragraph inside a list item carries on the item's line.
      else line ??= '';
    } else if (tag === 'br') {
      line ??= '';
      finish();
    }
  }
  finish();
  return lines.join('\n');
}

/** Whether there is anything written, ignoring empty list items. */
export const hasWords = (html: string) => decode(html.replace(/<[^>]*>/g, '')).trim() !== '';

/** Whether two notes look the same, ignoring line breaks between tags. */
export const sameHtml = (a: string, b: string) => tidy(a) === tidy(b);
const tidy = (html: string) => html.replace(/<\/?html>/g, '').replace(/>\s*\n\s*/g, '>').replace(/\s*\n\s*</g, '<').trim();
