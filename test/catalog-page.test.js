import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../src/main.js", import.meta.url), "utf8");

test("the site locale selector controls the interface without a catalog language filter", () => {
  assert.match(page, /id="locale-select"/);
  assert.match(page, /localeSelect\.addEventListener\("change",\s*refreshLocale\)/);
  assert.doesNotMatch(page, /id="language-filter"/);
});

test("Kitab initializes and synchronizes search and saved-only URL state", () => {
  assert.match(page, /readCatalogRouteState\(window\.location\.search\)/u);
  assert.match(page, /searchInput\.value = initialRouteState\.query/u);
  assert.match(page, /favoritesOnly = initialRouteState\.savedOnly/u);
  assert.match(page, /buildCatalogRouteUrl\(window\.location/u);
  assert.match(page, /syncCatalogRoute\(\)/u);
});

test("Kitab search synchronizes its route immediately and coalesces rendering", () => {
  const searchHandler = page.match(
    /searchInput\.addEventListener\("input",\s*\(\)\s*=>\s*\{([\s\S]*?)\n\}\);/u
  )?.[1];

  assert.ok(searchHandler, "expected the Kitab search input handler");
  assert.match(searchHandler, /currentPage = 1/u);
  const routeSyncIndex = searchHandler.indexOf("syncCatalogRoute()");
  const timerClearIndex = searchHandler.indexOf("clearTimeout(");
  const renderScheduleIndex = searchHandler.indexOf("setTimeout(");
  assert.ok(routeSyncIndex >= 0, "search should synchronize the route");
  assert.ok(timerClearIndex > routeSyncIndex, "the route should update before render scheduling");
  assert.ok(renderScheduleIndex > timerClearIndex, "a later input should replace the pending render");
  assert.match(searchHandler, /setTimeout\([\s\S]*?,\s*120\)/u);
  assert.match(
    page,
    /function resetFilters\(\)\s*\{[\s\S]*?clearTimeout\(searchRenderTimer\)[\s\S]*?searchRenderTimer = null/u
  );
});

test("tablet navigation wraps before the shared header overflows", async () => {
  const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  const tabletRule = [...styles.matchAll(
    /@media \(min-width:\s*721px\)\s+and\s+\(max-width:\s*980px\)\s*\{([\s\S]*?)\n\}/gu
  )].map((match) => match[1]).find((rule) => rule.includes(".header-inner"));

  assert.ok(tabletRule, "expected a tablet-specific layout rule");
  assert.match(tabletRule, /\.header-inner\s*\{[^}]*flex-wrap:\s*wrap/u);
  assert.match(tabletRule, /\.main-nav\s*\{[^}]*width:\s*100%[^}]*order:\s*3/u);
});

test("shared catalog controls meet 44px touch targets", async () => {
  const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  assert.match(styles, /\.text-button\s*\{[^}]*min-height:\s*44px/u);
  assert.match(styles, /\.subject-filter-button\s*\{[^}]*min-height:\s*44px/u);
  assert.match(styles, /\.sort-control select\s*\{[^}]*min-height:\s*44px/u);
});

test("Kitab Hadith catalog includes the six supplied Google Drive sources", async () => {
  const catalog = JSON.parse(await readFile(new URL("../src/kumpulanKitap.json", import.meta.url), "utf8"));
  const links = catalog.filter((book) => book.sourceUrl?.includes("google.com"));
  assert.equal(links.length, 6);
  assert.ok(links.every((book) => book.subjectId === "hadis"));
  assert.ok(links.every((book) => book.format === "pdf"));
  assert.ok(links.every((book) =>
    [
      "16NT29ZIR4wmqo2PaqiiPjYAeL26JAUhu",
      "1RxrNUHxb-dU4opB44YZgQtxt4zWial-M",
      "1m7C-GO4h2Fy6UM7JqFzY4Qdb1HwmApG3",
      "1f2wArm8U5zSadY0uqjZXAvM22qXYtrGm",
      "1CJhgF0h87zAOPO6b_FIjuCMsj4zZc5jI",
      "1Kb8nX4TTYNKhFWPkfEpgxbUKwSOLzYs"
    ].some((id) => book.sourceUrl.includes(id))
  ));
});

test("Kitab exposes local reading history with reopen and remove actions", () => {
  assert.match(page, /createReadingHistoryStore/u);
  assert.match(page, /id="reading-history"/u);
  assert.match(page, /function renderReadingHistory\(\)/u);
  assert.match(page, /readingHistoryStore\.recordOpen\(book\)/u);
  assert.match(page, /readingHistoryStore\.remove\(book\.id\)/u);
  assert.match(page, /readingHistoryStore\.list\(\)\s*\.slice\(0,\s*3\)/u);
});
