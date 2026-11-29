import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [styles, catalogPage, catalogScript, derslerPage, redesignStyles] = await Promise.all([
  readFile(new URL("../src/style.css", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/main.js", import.meta.url), "utf8"),
  readFile(new URL("../dersler.html", import.meta.url), "utf8"),
  readFile(new URL("../src/redesign.css", import.meta.url), "utf8")
]);

test("shared catalog tokens match Belajar's palette and raised controls", () => {
  for (const [token, value] of [
    ["paper", "#EEF4E8"],
    ["surface", "#FFFFFF"],
    ["ink", "#1F3324"],
    ["muted", "#4F6A55"],
    ["green", "#2F7A40"],
    ["green-soft", "#DCEAD2"],
    ["brass-light", "#FFD75E"],
    ["line", "#D6E5CC"],
    ["edge", "#CFE0C4"],
    ["radius-sm", "12px"],
    ["radius-md", "16px"],
    ["radius-lg", "22px"],
    ["raised", "0 4px 0 var(--edge)"]
  ]) {
    assert.match(styles, new RegExp(`--${token}:\\s*${value.replace(/[()]/g, "\\$&")}`));
  }
  assert.match(styles, /\[data-theme="dark"\]/u);
  for (const [token, value] of [
    ["paper", "#0F1A13"],
    ["surface", "#17261C"],
    ["ink", "#E8F1E6"],
    ["muted", "#A9C0AB"],
    ["green", "#6CC47C"],
    ["green-soft", "rgba(108, 196, 124, .16)"],
    ["sun", "#F5C842"],
    ["line", "#2A4232"],
    ["edge", "#0A120D"]
  ]) {
    assert.match(styles, new RegExp(`--${token}:\\s*${value.replace(/[()]/g, "\\$&")}`));
  }
});

test("Kitab and Dersler load the Bright Duolingo Modern font stack", () => {
  for (const page of [catalogPage, derslerPage]) {
    assert.match(page, /family=Bricolage\+Grotesque/u);
    assert.match(page, /family=Fredoka/u);
    assert.match(page, /family=DM\+Mono/u);
    assert.match(page, /family=Amiri/u);
  }
  assert.match(redesignStyles, /--mk-font-body:\s*"Fredoka"/u);
  assert.match(redesignStyles, /--mk-font-display:\s*"Bricolage Grotesque"/u);
  assert.match(redesignStyles, /--mk-font-mono:\s*"DM Mono"/u);
  assert.match(redesignStyles, /--mk-font-arabic:\s*"Amiri"/u);
  assert.match(catalogScript, /id="theme-toggle"/u);
  assert.match(derslerPage, /id="theme-toggle"/u);
});
