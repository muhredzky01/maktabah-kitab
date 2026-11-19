import assert from "node:assert/strict";
import test from "node:test";
import {
  footnoteEntries,
  footnoteForIndex,
  sanitizeFootnoteHtml,
  splitTranslationFootnotes
} from "../src/quran/footnotes.js";

test("footnote markup is reduced to inert plain text", () => {
  const value = '<script>alert(1)</script><b onclick="steal()">Catatan</b> ' +
    '<img src=x onerror=alert(1)><style>body{display:none}</style>kaki.';

  const text = sanitizeFootnoteHtml(value);

  assert.equal(text, "Catatan kaki.");
  assert.doesNotMatch(text, /script|onclick|onerror|<img|<style/iu);
});

test("footnote entries preserve provider order and strip provider numbering", () => {
  const entries = footnoteEntries(
    "<p>1. Catatan pertama.</p><p>2) Catatan kedua.</p>"
  );

  assert.deepEqual(entries, ["Catatan pertama.", "Catatan kedua."]);
  assert.equal(footnoteForIndex(entries, 2), "Catatan kedua.");
  assert.equal(footnoteForIndex(entries, 9), "");
});

test("translation footnote markers become inert marker parts", () => {
  const parts = splitTranslationFootnotes(
    "Terjemahan<sup>1</sup> lanjutan<script>alert(1)</script>."
  );

  assert.deepEqual(parts, [
    { type: "text", text: "Terjemahan" },
    { type: "marker", index: 1 },
    { type: "text", text: "lanjutan." }
  ]);
});

test("unavailable or malformed footnote values return empty text", () => {
  for (const value of [null, undefined, 12, {}, []]) {
    assert.equal(sanitizeFootnoteHtml(value), "");
    assert.deepEqual(splitTranslationFootnotes(value), []);
    assert.deepEqual(footnoteEntries(value), []);
  }
});
