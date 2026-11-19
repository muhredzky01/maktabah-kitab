import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [styles, catalogPage, catalogScript, derslerPage] = await Promise.all([
  readFile(new URL("../src/style.css", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/main.js", import.meta.url), "utf8"),
  readFile(new URL("../dersler.html", import.meta.url), "utf8")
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

test("Kitab and Dersler load Belajar's Latin, Arabic, and display fonts", () => {
  for (const page of [catalogPage, derslerPage]) {
    assert.match(page, /family=Plus\+Jakarta\+Sans/u);
    assert.match(page, /family=Amiri/u);
    assert.match(page, /family=Baloo\+2/u);
  }
  assert.match(styles, /--sans:\s*"Plus Jakarta Sans"/u);
  assert.match(styles, /--serif:\s*"Amiri"/u);
  assert.match(styles, /--display:\s*"Baloo 2"/u);
  assert.match(catalogScript, /id="theme-toggle"/u);
  assert.match(derslerPage, /id="theme-toggle"/u);
});
