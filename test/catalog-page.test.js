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

test("Quran route navigation sends Kitab to the Kitab catalog", () => {
  assert.match(page, /href="\/index\.html#katalog"/u);
  assert.match(page, /href="#katalog"[\s\S]*href="\/quran"/u);
});

test("shared catalog controls meet 44px touch targets", async () => {
  const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  assert.match(styles, /\.text-button\s*\{[^}]*min-height:\s*44px/u);
  assert.match(styles, /\.subject-filter-button\s*\{[^}]*min-height:\s*44px/u);
  assert.match(styles, /\.sort-control select\s*\{[^}]*min-height:\s*44px/u);
});

test("book cards show title-aware covers and keep one visible reading action", async () => {
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  const cardBuilder = page.match(/function makeBookCard\(book\)\s*\{([\s\S]*?)\n\}/u)?.[1];
  const listBuilder = page.match(/function makeBookListItem\(book\)\s*\{([\s\S]*?)\n\}/u)?.[1];

  assert.ok(cardBuilder, "expected the existing book card builder");
  assert.ok(listBuilder, "expected the existing subject list builder");
  assert.ok(page.match(/createCatalogHeroArt\(document,\s*"kitab"\)/u), "expected Kitab-specific hero artwork");
  assert.match(cardBuilder, /createBookCover/u);
  assert.doesNotMatch(cardBuilder, /coverButton|cover-button/u);
  assert.match(cardBuilder, /article\.append\(cover,\s*meta,\s*cardBody\)/u);
  assert.match(listBuilder, /createBookCover/u);
  assert.match(cardBuilder, /element\("button", "read-button"/u);
  assert.match(cardBuilder, /makeFavoriteButton\(book,\s*displayTitle\)/u);
  assert.match(styles, /\.catalog-book-cover/u);
  assert.match(styles, /\.catalog-hero-art/u);
  assert.match(styles, /\.read-button\s*\{[^}]*min-height:\s*44px/su);
  assert.match(styles, /\.favorite-button\s*\{[^}]*width:\s*44px[^}]*height:\s*44px/su);
});

test("Kitab Hadith catalog does not show placeholder Google Drive entries", async () => {
  const catalog = JSON.parse(await readFile(new URL("../src/kumpulanKitap.json", import.meta.url), "utf8"));
  assert.equal(catalog.filter((book) => /^Google Drive Hadis \d+$/u.test(book.title)).length, 0);
});

test("Kitab exposes local reading history with reopen and remove actions", () => {
  assert.match(page, /createReadingHistoryStore/u);
  assert.match(page, /id="reading-history"/u);
  assert.match(page, /function renderReadingHistory\(\)/u);
  assert.match(page, /readingHistoryStore\.recordOpen\(book\)/u);
  assert.match(page, /readingHistoryStore\.remove\(book\.id\)/u);
  assert.match(page, /readingHistoryStore\.list\(\)\s*\.slice\(0,\s*3\)/u);
});

test("book reader omits its retired outline, original-link, and offline-save controls", () => {
  for (const retiredControl of [
    'id="reader-toc"',
    'id="reader-toc-toggle"',
    'id="reader-original-link"',
    'id="reader-file-link"',
    'id="reader-offline-toggle"',
    'class="offline-pdf-control"'
  ]) {
    assert.equal(page.includes(retiredControl), false, `${retiredControl} is removed`);
  }
  assert.match(page, /function loadReaderOfflineRecord\(book\)/u);
});

test("subject list cards keep one visible, translated open-book action", () => {
  const listBuilder = page.match(/function makeBookListItem\(book\)\s*\{([\s\S]*?)\n\}/u)?.[1];
  assert.ok(listBuilder, "expected the existing subject list builder");
  assert.match(listBuilder, /element\("h3",\s*"subject-book-title"/u);
  assert.match(listBuilder, /element\("button",\s*"subject-book-open"/u);
  assert.match(listBuilder, /translate\("book\.read"\)/u);
  assert.match(listBuilder, /openButton\.addEventListener\("click",\s*\(\)\s*=>\s*openReader\(book\)\)/u);
  assert.doesNotMatch(listBuilder, /titleHeading\.addEventListener/u);
});

test("mobile subject rows retain a readable title column after catalog overrides", async () => {
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  const mobileRuleStart = styles.indexOf("@media (max-width: 720px)");
  const listRuleStart = styles.indexOf(".book-grid.is-subject-list .subject-book-item", mobileRuleStart);
  const listRuleEnd = styles.indexOf("}", listRuleStart);

  assert.ok(mobileRuleStart >= 0, "expected the mobile catalog rules");
  assert.ok(listRuleStart > mobileRuleStart, "expected a sufficiently specific mobile subject-row rule");
  assert.match(styles.slice(listRuleStart, listRuleEnd), /display:\s*grid/u);
});

test("reading history uses a contained cover and full-size, wrapping actions", async () => {
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  const i18n = await readFile(new URL("../src/i18n.js", import.meta.url), "utf8");
  const historyRenderer = page.match(/function renderReadingHistory\(\)\s*\{([\s\S]*?)\n\}/u)?.[1];
  assert.ok(historyRenderer, "expected the reading-history renderer");
  assert.match(historyRenderer, /createBookCover/u);
  assert.match(historyRenderer, /recent-reading-cover/u);
  assert.match(historyRenderer, /history\.continue/u);
  assert.match(historyRenderer, /recent-reading-title/u);
  for (const label of ["Lanjutkan", "Devam et", "Continue", "متابعة"]) {
    assert.ok(i18n.includes(`"history.continue": "${label}"`), `${label} should be localized`);
  }
  assert.match(styles, /\.recent-reading-item\s*\{[^}]*flex-wrap:\s*wrap/su);
  assert.match(styles, /\.recent-reading-cover\s*\{[^}]*width:\s*var\(--kitab-cover-thumbnail-width\)/su);
  assert.match(styles, /\.recent-reading-cover\s*\{[^}]*aspect-ratio:\s*2\s*\/\s*3/su);
  const historyTitle = styles.match(/\.recent-reading-title\s*\{([^}]+)\}/u)?.[1];
  assert.ok(historyTitle, "expected a visible reading-history title");
  assert.doesNotMatch(historyTitle, /line-clamp|overflow:\s*hidden/u);
  assert.match(styles, /\.recent-reading-actions\s*\{[^}]*flex-wrap:\s*wrap/su);
  assert.match(styles, /\.recent-reading-remove\s*\{[^}]*min-width:\s*44px/su);
  assert.match(styles, /\.recent-reading-remove\s*\{[^}]*white-space:\s*nowrap/su);
});

test("selected catalog subjects show a localized description", async () => {
  const i18n = await readFile(new URL("../src/i18n.js", import.meta.url), "utf8");
  assert.match(page, /renderSubjectDescription\(\)/u);
  assert.match(page, /subject-description/u);
  for (const subjectId of [
    "fikih-hukum-islam",
    "tafsir",
    "quran",
    "hadis",
    "aqidah-kalam",
    "bahasa-arab",
    "tanya-jawab-islam"
  ]) {
    const descriptions = i18n.match(new RegExp(`"subject\\.description\\.${subjectId}"`, "gu")) ?? [];
    assert.equal(descriptions.length, 4, `${subjectId} should be translated in all four locales`);
  }
});

test("catalog pagination uses complete labels and a mobile-safe two-button layout", async () => {
  const i18n = await readFile(new URL("../src/i18n.js", import.meta.url), "utf8");
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  assert.match(i18n, /"pagination\.previous":\s*"Halaman sebelumnya"/u);
  assert.match(i18n, /"pagination\.next":\s*"Halaman berikutnya"/u);
  assert.match(styles, /\.catalog-pagination\s*\{[^}]*display:\s*grid/su);
  assert.match(styles, /\.page-button\s*\{[^}]*white-space:\s*normal/su);
  assert.match(styles, /\.page-button\s*\{[^}]*min-height:\s*48px/su);
});

test("catalog and lesson surfaces share the specified dark-green palette", async () => {
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  assert.match(styles, /--mk-primary:\s*#14532D/u);
  assert.match(styles, /--mk-primary-bright:\s*#15803D/u);
  assert.match(styles, /--mk-primary-lip:\s*#14532D/u);
  assert.match(styles, /--mk-sky:\s*#14532D/u);
  assert.match(styles, /--mk-fox:\s*#14532D/u);
  assert.match(styles, /--mk-grape:\s*#14532D/u);
});

test("book cover artwork preserves full titles in normalized portrait covers", async () => {
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  assert.match(styles, /\.catalog-book-cover\s*\{[^}]*aspect-ratio:\s*2\s*\/\s*3/su);
  assert.match(styles, /\.catalog-book-cover\s*\{[^}]*container-type:\s*inline-size/su);
  const titleStyles = styles.match(/\.catalog-book-cover-title\s*\{([^}]+)\}/u)?.[1];
  assert.ok(titleStyles, "expected visible cover title styles");
  assert.match(titleStyles, /(?:-webkit-line-clamp:\s*3|line-clamp:\s*3)/u);
  assert.match(titleStyles, /overflow:\s*hidden/u);
  assert.match(styles, /\.catalog-book-cover-title\s*\{[^}]*overflow-wrap:\s*anywhere/su);
  assert.match(styles, /\.catalog-book-cover-title\s*\{[^}]*text-wrap:\s*balance/su);
  assert.doesNotMatch(styles, /\.catalog-book-cover\.has-long-title \.catalog-book-cover-tag\s*\{\s*display:\s*none;\s*\}/u);
});

test("live kitab and history titles wrap without line clamping or clipped labels", async () => {
  const styles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
  const baseStyles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  const bookTitle = styles.match(/\.book-title\s*\{([^}]+)\}/u)?.[1];
  const historyTitle = styles.match(/\.recent-reading-title\s*\{([^}]+)\}/u)?.[1];
  const historyButton = baseStyles.match(/\.recent-reading-open\s*\{([^}]+)\}/u)?.[1];

  assert.ok(bookTitle && historyTitle && historyButton, "expected visible live title styles");
  for (const titleStyles of [bookTitle, historyTitle]) {
    assert.doesNotMatch(titleStyles, /line-clamp|overflow:\s*hidden/u);
  }
  assert.match(historyButton, /white-space:\s*normal/u);
  assert.doesNotMatch(historyButton, /text-overflow:\s*ellipsis|overflow:\s*hidden/u);
});
