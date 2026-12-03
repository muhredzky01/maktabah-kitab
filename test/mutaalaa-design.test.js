import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../public/mutaalaa.html", import.meta.url), "utf8");
const styles = await readFile(
  new URL("../public/mutaalaa-assets/mutaalaa-redesign.css", import.meta.url),
  "utf8"
);

test("Mutaalaa keeps accessible navigation and save actions without book covers", () => {
  const navigation = page.match(/<nav class="mk-mobile-nav"[\s\S]*?<\/nav>/u)?.[0];
  assert.ok(navigation, "expected the shared mobile navigation");
  for (const destination of ["/index.html#katalog", "/quran", "/dersler.html", "/mutaalaa.html"]) {
    assert.ok(navigation.includes(`href="${destination}"`), `missing navigation destination ${destination}`);
  }
  assert.match(page, /mutaalaa-assets\/maktabah-link\.js/u);
  assert.doesNotMatch(page, /study-covers\.js/u);

  assert.match(styles, /\.mk-mobile-nav a\s*\{[^}]*min-height:\s*56px/u);
  assert.match(styles, /:focus-visible\s*\{[^}]*outline:\s*3px\s+solid\s+var\(--mk-focus\)/u);
  assert.match(
    styles,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.neu-button:hover,\s*\.neu-button:active,\s*\.neu-card-interactive:hover,\s*\.neu-card-interactive:active\s*\{[^}]*transform:\s*none/u
  );
  assert.match(styles, /\.neu-button\s*\{[^}]*box-shadow:\s*none/su);
  assert.doesNotMatch(styles, /\.neu-button\s*\{[^}]*border-bottom:\s*4px/u);
  assert.match(styles, /\.neu-button:hover,\s*\.neu-button:active\s*\{[^}]*transform:\s*none/su);
  assert.doesNotMatch(styles, /\.study-cover-band|\.cover-art/u);
});
