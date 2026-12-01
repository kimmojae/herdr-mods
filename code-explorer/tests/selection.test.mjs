import { test } from "node:test";
import assert from "node:assert/strict";
import { columnAt, isWide, rowAt, ordered, isEmpty, rangeOf, selectedText, untab, wordAt, textWidth } from "../mods/code-explorer/lib/selection.js";

test("columnAt rounds to the nearer letter edge", () => {
  assert.equal(columnAt("abcd", 0, 10, 20), 0);
  assert.equal(columnAt("abcd", 4, 10, 20), 0);
  assert.equal(columnAt("abcd", 6, 10, 20), 1);
  assert.equal(columnAt("abcd", 25, 10, 20), 3);
  assert.equal(columnAt("abcd", 500, 10, 20), 4);
});

test("columnAt counts Korean letters as wide", () => {
  assert.ok(isWide("가".codePointAt(0)));
  assert.ok(!isWide("a".codePointAt(0)));
  // "a가b": a 0-10, 가 10-30, b 30-40
  assert.equal(columnAt("a가b", 19, 10, 20), 1);
  assert.equal(columnAt("a가b", 21, 10, 20), 2);
  assert.equal(columnAt("a가b", 36, 10, 20), 3);
});

test("columnAt steps over a surrogate pair as one letter", () => {
  assert.equal(columnAt("😀x", 21, 10, 20), 2);
});

test("rowAt finds the row under a point, for one height or one per row", () => {
  assert.equal(rowAt(0, 20, 5), 0);
  assert.equal(rowAt(39, 20, 5), 1);
  assert.equal(rowAt(500, 20, 5), 4);
  assert.equal(rowAt(-3, 20, 5), 0);
  assert.equal(rowAt(25, [20, 8, 20], 3), 1);
  assert.equal(rowAt(28, [20, 8, 20], 3), 2);
  assert.equal(rowAt(999, [20, 8, 20], 3), 2);
});

test("ordered and isEmpty", () => {
  const sel = { anchor: { item: 3, col: 1 }, head: { item: 1, col: 5 }, stride: 1 };
  assert.deepEqual(ordered(sel), [sel.head, sel.anchor]);
  assert.ok(!isEmpty(sel));
  assert.ok(isEmpty(null));
  assert.ok(isEmpty({ anchor: { item: 2, col: 4 }, head: { item: 2, col: 4 }, stride: 1 }));
});

test("rangeOf gives each line's part and whether it runs past the end", () => {
  const sel = { anchor: { item: 1, col: 2 }, head: { item: 3, col: 4 }, stride: 1 };
  assert.equal(rangeOf(sel, 0, 10), null);
  assert.deepEqual(rangeOf(sel, 1, 10), { start: 2, end: 10, past: true });
  assert.deepEqual(rangeOf(sel, 2, 6), { start: 0, end: 6, past: true });
  assert.deepEqual(rangeOf(sel, 3, 10), { start: 0, end: 4, past: false });
  assert.equal(rangeOf(sel, 4, 10), null);
});

test("rangeOf keeps a Changes selection on its side", () => {
  const sel = { anchor: { item: 1, col: 0 }, head: { item: 5, col: 2 }, stride: 2 };
  assert.ok(rangeOf(sel, 3, 4));
  assert.equal(rangeOf(sel, 2, 4), null);
  assert.equal(rangeOf(sel, 4, 4), null);
});

test("selectedText joins the parts and skips items without text", () => {
  const items = ["hello", null, "world", "again"];
  const slice = (i, s, e) => (items[i] === null ? null : items[i].slice(s, e));
  const sel = { anchor: { item: 2, col: 3 }, head: { item: 0, col: 1 }, stride: 1 };
  assert.equal(selectedText(sel, items.length, slice), "ello\nwor");
  assert.equal(selectedText({ anchor: { item: 0, col: 2 }, head: { item: 0, col: 2 }, stride: 1 }, 4, slice), "");
});

test("untab maps a shown column back into text with tabs", () => {
  assert.equal(untab("\tx", 0), 0);
  assert.equal(untab("\tx", 4), 1);
  assert.equal(untab("\tx", 5), 2);
  assert.equal(untab("a\tb", 5), 2);
  assert.equal(untab("abc", 2), 2);
});

test("wordAt takes a word, a run of symbols or of spaces", () => {
  assert.deepEqual(wordAt("const fooBar = 1;", 8), [6, 12]);
  assert.deepEqual(wordAt("a  += b", 3), [3, 5]);
  assert.deepEqual(wordAt("a   b", 2), [1, 4]);
  assert.deepEqual(wordAt("마이그레이션 끝", 2), [0, 6]);
  assert.deepEqual(wordAt("abc", 9), [0, 3]);
  assert.deepEqual(wordAt("", 0), [0, 0]);
});

test("textWidth counts wide letters by the wide width", () => {
  assert.equal(textWidth("ab", 10, 20), 20);
  assert.equal(textWidth("a가", 10, 20), 30);
  assert.equal(textWidth("", 10, 20), 0);
});
