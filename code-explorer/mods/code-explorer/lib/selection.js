// Text selection in the viewer's Code and Changes lists, which draw their own rows (no text field
// to select in). A selection runs from `anchor` to `head`, each {item, col}: items are the list's
// rows, or in Changes each row's two sides (`stride` 2, so it stays on one side, as find counts
// them). Columns are UTF-16 offsets into the text as shown.

// East Asian wide and fullwidth letters, which a monospaced font's fallback draws wider.
const WIDE = [[0x1100, 0x115f], [0x2e80, 0x303e], [0x3041, 0x33ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff],
  [0xa960, 0xa97f], [0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe30, 0xfe4f], [0xff00, 0xff60], [0xffe0, 0xffe6],
  [0x1f300, 0x1f64f], [0x1f900, 0x1f9ff], [0x20000, 0x3fffd]];

export const isWide = (code) => WIDE.some(([a, b]) => code >= a && code <= b);

/** The column under `x` px from the start of `text`, given a narrow and a wide letter's width. */
export function columnAt(text, x, narrow, wide) {
  let at = 0;
  for (let i = 0; i < text.length;) {
    const code = text.codePointAt(i), w = isWide(code) ? wide : narrow;
    if (x < at + w / 2) return i;
    at += w;
    i += code > 0xffff ? 2 : 1;
  }
  return text.length;
}

/** How wide `text` is drawn, given a narrow and a wide letter's width (columnAt's measure). */
export function textWidth(text, narrow, wide) {
  let w = 0;
  for (const ch of text) w += isWide(ch.codePointAt(0)) ? wide : narrow;
  return w;
}

/** The row at `y` px down a list of `count` rows, each `sizes` high (one number, or one per row); clamped to the list. */
export function rowAt(y, sizes, count) {
  if (count <= 0) return 0;
  if (!Array.isArray(sizes)) return Math.max(0, Math.min(count - 1, Math.floor(y / sizes)));
  let top = 0;
  for (let i = 0; i < count; i++) {
    top += sizes[i];
    if (y < top) return i;
  }
  return count - 1;
}

const before =(a, b) => a.item < b.item || (a.item === b.item && a.col <= b.col);

/** The selection's two ends in reading order. */
export const ordered = (sel) => (before(sel.anchor, sel.head) ? [sel.anchor, sel.head] : [sel.head, sel.anchor]);

export const isEmpty = (sel) => !sel || (sel.anchor.item === sel.head.item && sel.anchor.col === sel.head.col);

/**
 * What of `item` (its text `length` long) is selected: [start, end) and `past` when the selection
 * goes on past its end. Null when none of it is.
 */
export function rangeOf(sel, item, length) {
  if (isEmpty(sel)) return null;
  const [a, b] = ordered(sel);
  if (item < a.item || item > b.item || (item - a.item) % sel.stride) return null;
  return { start: item === a.item ? Math.min(a.col, length) : 0, end: item === b.item ? Math.min(b.col, length) : length, past: item !== b.item };
}

/** The selected text, a line per item; `slice(item, start, end)` gives an item's part, null for none. */
export function selectedText(sel, count, slice) {
  if (isEmpty(sel)) return "";
  const [a, b] = ordered(sel);
  const out = [];
  for (let i = a.item; i <= Math.min(b.item, count - 1); i += sel.stride) {
    const part = slice(i, i === a.item ? a.col : 0, i === b.item ? b.col : Infinity);
    if (part !== null) out.push(part);
  }
  return out.join("\n");
}

/** `raw`'s offset for column `col` of its shown text, where each tab was drawn as four spaces. */
export function untab(raw, col) {
  let shown = 0;
  for (let i = 0; i < raw.length; i++) {
    if (shown >= col) return i;
    shown += raw[i] === "\t" ? 4 : 1;
  }
  return raw.length;
}

const WORD = /[\p{L}\p{N}_$]/u;

/** The word (or run of other non-space characters, or of spaces) at `col`, as a double-click takes it. */
export function wordAt(text, col) {
  if (!text) return [0, 0];
  const at = Math.min(col, text.length - 1);
  const kind = (ch) => (WORD.test(ch) ? 0 : /\s/.test(ch) ? 1 : 2);
  const k = kind(text[at]);
  let start = at, end = at + 1;
  while (start > 0 && kind(text[start - 1]) === k) start--;
  while (end < text.length && kind(text[end]) === k) end++;
  return [start, end];
}
