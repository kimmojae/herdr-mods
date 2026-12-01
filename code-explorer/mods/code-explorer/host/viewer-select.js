// Selecting text in Code and Changes, whose rows draw their own text: drag, double-click a word,
// triple-click a line, ⇧click to extend; ⌘C copies (tabs as the file has them), ⌘A selects the
// file, Esc clears. A virtual list's rows can't take handlers, so the list's box hears the pointer
// and works out the row from the scroll offset and the column from letter widths, measured by
// two hidden probes in the font. Methods of the one View class (main.js).
import { div } from "gpui-kit";
import { ScrollHandle } from "gpui-base";
import { settings } from "herdr";
import { columnAt, isEmpty, rangeOf, selectedText, wordAt, textWidth } from "../lib/selection.js";

const PROBE = 40; // letters in each probe
const SCROLLBAR = 14; // px at the box's right edge left to the scrollbar

const zoom = () => settings().zoom ?? 1;

export const viewerSelectMethods = {
  initSelect() {
    this.codeX = ScrollHandle.new(); // the code view's sideways scroll
    this.sel = null;
  },

  /**
   * Each render of a list: its items (the shown text, null where there is none), `copy(item,
   * start, end)` for what ⌘C takes of one, the stride (2 in Changes: one side at a time), and
   * `hit(x, y, width, side)` → {item, x}: the item at a point in the list's box and the point's x
   * from that item's text start (script px; `side` keeps Changes on one side).
   * A different view or row count drops the selection: its items no longer line up.
   */
  selectIn(view, items, copy, stride, hit) {
    const key = `${view}:${items.length}`;
    if (this.selKey !== key) { this.selKey = key; this.sel = null; this.selDrag = false; }
    this.selItems = items; this.selCopy = copy; this.selStride = stride; this.selHit = hit;
  },

  clearSelection() { this.sel = null; this.selDrag = false; },

  hasSelection() { return !isEmpty(this.sel); },

  letterWidths() {
    const narrow = this.letters?.narrow || (settings().font_size ?? 14) * 0.6;
    return [narrow, this.letters?.wide || narrow * 2];
  },

  // Where `item`'s selection sits behind its text ({left, width} from the text's start; a letter
  // more when it goes on past the end), or null. A bar behind the text, not split runs, so the
  // letters don't move while the selection does.
  selectBar(item, text) {
    const range = this.sel ? rangeOf(this.sel, item, text.length) : null;
    if (!range) return null;
    const [narrow, wide] = this.letterWidths();
    const left = textWidth(text.slice(0, range.start), narrow, wide);
    const width = textWidth(text.slice(range.start, range.end), narrow, wide) + (range.past ? narrow : 0);
    return width > 0 ? { left, width } : null;
  },

  letterProbes() {
    const probe = (id, letter, k) => div().id(id).absolute().top(0).left(0).flex_none().whitespace_nowrap().opacity(0)
      .on_size_change((size) => { this.letters = { ...this.letters, [k]: size.width / zoom() / PROBE }; })
      .child(letter.repeat(PROBE));
    return [probe("v-probe-narrow", "0", "narrow"), probe("v-probe-wide", "가", "wide")];
  },

  // The list's box: pointer handlers for selecting, on an element outside the list's renderer.
  selectable(el) {
    return el.cursor_text()
      .on_mouse_down("left", (e, cx) => this.selectDown(e, cx))
      .on_window_mouse_move((e, cx) => this.selectMove(e, cx));
  },

  pointAt(e, side) {
    const z = zoom(), p = e.local_position ?? { x: 0, y: 0 };
    const hit = this.selHit(p.x / z, p.y / z, (e.bounds?.width ?? 0) / z, side);
    const text = this.selItems?.[hit.item];
    if (text == null) return null;
    return { item: hit.item, col: columnAt(text, hit.x, ...this.letterWidths()) };
  },

  selectDown(e, cx) {
    if (!this.selHit || !e.local_position) return;
    if (e.bounds && e.local_position.x > e.bounds.width - SCROLLBAR * zoom()) return;
    const p = this.pointAt(e);
    if (!p) return;
    const text = this.selItems[p.item], item = p.item, stride = this.selStride;
    if (e.click_count >= 3) this.sel = { anchor: { item, col: 0 }, head: { item, col: text.length }, stride };
    else if (e.click_count === 2) {
      const [start, end] = wordAt(text, p.col);
      this.sel = { anchor: { item, col: start }, head: { item, col: end }, stride };
    } else if (e.modifiers?.shift && this.sel && (item - this.sel.anchor.item) % stride === 0) this.sel = { ...this.sel, head: p };
    else this.sel = { anchor: p, head: p, stride };
    this.selDrag = true;
    cx.notify();
  },

  // Anywhere in the window while a drag is held: the selection's end follows, on the side it began.
  selectMove(e, cx) {
    if (!this.selDrag || !this.sel) return;
    if (e.pressed_button !== "left") { this.selDrag = false; return; }
    const p = this.pointAt(e, this.sel.stride > 1 ? this.sel.anchor.item % this.sel.stride : undefined);
    if (!p || (p.item === this.sel.head.item && p.col === this.sel.head.col)) return;
    this.sel = { ...this.sel, head: p };
    cx.notify();
  },

  selectEnd() { this.selDrag = false; },

  // ⌘C, ⌘A and Esc; true when the key was taken.
  selectKey(e, cx) {
    const key = String(e.key).toLowerCase(), cmd = e.modifiers?.platform;
    const items = this.selItems;
    if (!items || !this.findable()) return false;
    if (cmd && key === "c" && this.hasSelection()) {
      cx.write_to_clipboard(selectedText(this.sel, items.length, this.selCopy));
    } else if (cmd && key === "a") {
      // In Changes, the file's side.
      const stride = this.selStride, first = stride - 1;
      let last = first;
      for (let i = first; i < items.length; i += stride) if (items[i] != null) last = i;
      this.sel = { anchor: { item: first, col: 0 }, head: { item: last, col: items[last]?.length ?? 0 }, stride };
      cx.notify();
    } else if (key === "escape" && !this.finding && this.hasSelection()) {
      this.clearSelection();
      cx.notify();
    } else return false;
    cx.stop_propagation();
    return true;
  },
};
