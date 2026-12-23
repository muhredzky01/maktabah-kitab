import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../public/mutaalaa.html", import.meta.url), "utf8");
const styles = await readFile(
  new URL("../public/mutaalaa-assets/mutaalaa-redesign.css", import.meta.url),
  "utf8"
);

test("Mutaalaa uses Stitch hero art and portrait study covers without changing navigation", () => {
  const navigation = page.match(/<nav class="mk-mobile-nav"[\s\S]*?<\/nav>/u)?.[0];
  assert.ok(navigation, "expected the shared mobile navigation");
  for (const destination of ["/index.html#katalog", "/quran", "/dersler.html", "/mutaalaa.html"]) {
    assert.ok(navigation.includes(`href="${destination}"`), `missing navigation destination ${destination}`);
  }
  assert.match(page, /mutaalaa-assets\/maktabah-link\.js/u);
  assert.doesNotMatch(page, /study-covers\.js/u);

  assert.match(styles, /hero-mutaalaa-stitch\.png/u);
  assert.match(styles, /\.kitab-grid \.book-card\[data-book-id\] \.book-chip\s*\{[^}]*width:\s*72px[^}]*height:\s*108px/su);
  assert.match(styles, /\.book-chip::before\s*\{[^}]*content:\s*var\(--study-cover-title/u);
  assert.match(styles, /\.book-chip::after\s*\{[^}]*content:\s*var\(--study-cover-label/u);
  const studyCovers = [
    ["quduri", "el-Kudûrî", "FIQH"],
    ["talhis", "Telhîs", "BELAGAT"],
    ["kafiye", "el-Kâfiye", "NAHWU"],
    ["menar", "el-Menâr", "USUL"],
    ["akaid", "el-Akāid", "AKAID"],
    ["maksud", "el-Maksûd", "SARF"]
  ];
  for (const [id, title, label] of studyCovers) {
    const coverRule = styles.match(
      new RegExp(`\\.kitab-grid \\.book-card\\[data-book-id="${id}"\\]\\s*\\{[^}]*\\}`, "u")
    )?.[0];
    assert.ok(coverRule, `missing cover for ${id}`);
    assert.ok(coverRule.includes(`--study-cover-title: "${title}"`), `missing title for ${id}`);
    assert.ok(coverRule.includes(`--study-cover-label: "${label}"`), `missing label for ${id}`);
  }
  assert.match(styles, /\.mk-mobile-nav a\s*\{[^}]*min-height:\s*56px/u);
  assert.match(styles, /:focus-visible\s*\{[^}]*outline:\s*3px\s+solid\s+var\(--mk-focus\)/u);
  assert.match(
    styles,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.neu-button:hover,\s*\.neu-button:active,\s*\.neu-card-interactive:hover,\s*\.neu-card-interactive:active\s*\{[^}]*transform:\s*none/u
  );
  assert.match(styles, /\.neu-button\s*\{[^}]*border-bottom-width:\s*4px/su);
  assert.match(styles, /\.neu-button:hover\s*\{[^}]*transform:\s*translateY\(-2px\)/su);
  assert.match(styles, /\.neu-button:active\s*\{[^}]*transform:\s*translateY\(2px\)/su);
});
