# Catalog Cleanup and Four-Language UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove all Kelas 1–12 entries and only individually curated, clearly unrelated titles while making the catalog, reader, and Dersler UI available in Indonesian, Turkish, English, and Arabic.

**Architecture:** Extend the existing shared catalog exclusion helper so the checked-in JSON and Drive sync use the same exact rules. Add a small shared locale module for locale choice, translations, and document direction; wire the catalog/reader and Dersler pages to it without changing source book or category names.

**Tech Stack:** Vanilla JavaScript, Vite, Node.js built-in test runner, existing CSS; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-09-catalog-cleanup-localization-design.md`

## Global Constraints

- "Exclude all records whose normalized category exactly matches `Kelas 1` through `Kelas 12`."
- "Beyond those categories, exclude only individually curated titles whose titles clearly establish that they are unrelated to Islam, including general-school textbooks and clearly secular works in mixed psychology, counseling, philosophy, theory, or education collections."
- "Keep ambiguous titles and mixed categories. Do not remove a category merely because its name is broad or contains a subject that can have Islamic works."
- "Do not delete or change any source files in Google Drive."
- "Do not translate book titles, category names, source paths, or course/collection names; preserve their original source spelling and language."
- "Do not introduce fuzzy keyword or category-wide exclusions beyond the already approved 54-category policy and the explicit Kelas rule."
- "Prefer a previously saved locale; otherwise choose the first supported language from browser preferences, falling back to Indonesian."
- "Arabic uses right-to-left page direction and layout-aware styling; other locales remain left-to-right."
- Keep the existing vanilla JavaScript/Vite stack and do not add dependencies.
- Keep the approved green/brass manuscript-library visual identity and existing catalog, reader, and lesson behavior.

## Review Focus

- A category named `Kelas 1` through `Kelas 12` is excluded, but a similarly named category such as `Kelas 13` or `Ke-Nu-an` is not; test both against the exact category helper.
- A curated title is excluded only on an exact normalized-title match, not because it contains a matching word; test both the title and a longer title containing it.
- A mixed-category Islamic or ambiguous title remains unless it is explicitly curated; test retained examples alongside removed titles.
- A valid saved locale wins over browser preferences, supported browser language tags resolve to their base locale, and unsupported preferences fall back to Indonesian; test resolver precedence and invalid values.
- Arabic changes document `lang` and `dir` to `ar` and `rtl` while preserving automatic direction for source-language titles; test locale metadata and inspect rendered Arabic layouts.

---

### Task 1: Apply the precise catalog exclusion policy

**Files:**
- Modify: `src/catalogExclusions.js`
- Modify: `src/books.json`
- Modify: `test/catalog-exclusions.test.js`
- Modify: `test/catalog.test.js`
- Verify: `scripts/sync-drive-catalog.js`

**Interfaces:**
- Consumes: Existing `filterCatalogBooks(books)` and the existing 54-category exclusion set.
- Produces: `isExcludedCatalogBook(book)` plus the extended `filterCatalogBooks(books)` applying all three rules: the existing 54 exact categories, exact categories `Kelas 1`–`Kelas 12`, and a reviewed exact-title set. Drive sync and checked-in data use the same helper.

- [ ] **Step 1: Add failing policy tests** for exact Kelas categories, non-matching nearby category names, exact normalized title matching, substring non-matching, preservation of ambiguous/mixed-category books, and unchanged input arrays.
- [ ] **Step 2: Run `node --test test/catalog-exclusions.test.js`** and confirm the new cases fail against the current helper.
- [ ] **Step 3: Review titles in the mixed target subjects and add only clearly unrelated titles to an explicit normalized exact-title set** in `src/catalogExclusions.js`. Do not use the exploratory broad keyword scan as an exclusion rule; keep ambiguous and Islamic titles.
- [ ] **Step 4: Implement `isExcludedCatalogBook(book)`** and update `filterCatalogBooks(books)` to apply it alongside the existing category policy. Match Kelas category names exactly after trimming and case normalization; match titles exactly after Unicode normalization, whitespace normalization, and case normalization.
- [ ] **Step 5: Apply the shared filter to `src/books.json` and confirm `scripts/sync-drive-catalog.js` uses the same policy** before writing future sync results. Preserve every retained record's metadata and URLs.
- [ ] **Step 6: Run `node --test test/catalog-exclusions.test.js test/catalog.test.js`** and confirm tests pass, all Kelas categories and curated titles are absent, and retained Islamic/ambiguous examples remain.

### Task 2: Add shared locale selection and translation foundations

**Files:**
- Create: `src/i18n.js`
- Create: `test/i18n.test.js`
- Modify: `dersler.html`
- Modify: `src/main.js`
- Modify: `src/dersler.js`

**Interfaces:**
- Produces: `supportedLocales`, `resolveLocale({ storedLocale, preferredLanguages })`, `getLocale({ storage, preferredLanguages })`, `setLocale(locale, { storage, root })`, `translate(key, values)`, and `applyLocale(locale, root)`. Locale metadata maps `id`, `tr`, `en`, and `ar` to their document language tags and direction. Optional storage/root/preferences arguments provide deterministic tests; browser globals are the runtime defaults.
- Uses the local-storage key `maktabah-locale`. Translation lookup must fail visibly for missing keys during development/tests rather than silently presenting Indonesian text in another locale.

- [ ] **Step 1: Add failing tests** for all four supported locales, valid stored-locale precedence, browser tags such as `tr-TR` and `ar-EG`, unsupported-locale fallback to `id`, explicit locale persistence, and `lang`/`dir` updates.
- [ ] **Step 2: Run `node --test test/i18n.test.js`** and confirm the new module/API is missing.
- [ ] **Step 3: Implement the locale metadata, resolver, persistence, translation lookup, and document application functions** in `src/i18n.js`, using the native browser APIs and no dependency.
- [ ] **Step 4: Add the accessible language selector to both page headers** and initialize each document from `getLocale()`. Option labels use native names: Bahasa Indonesia, Türkçe, English, العربية.
- [ ] **Step 5: Run `node --test test/i18n.test.js`** and confirm all resolver and direction tests pass.

### Task 3: Localize the catalog and PDF reader

**Files:**
- Modify: `src/i18n.js`
- Modify: `src/main.js`
- Modify: `src/style.css`
- Modify: `index.html`
- Modify: `test/i18n.test.js`

**Interfaces:**
- Consumes: Task 2's `translate`, `getLocale`, `setLocale`, and `applyLocale`.
- Produces: Complete locale strings for catalog navigation, discovery, filters, sorting, grid/list controls, pagination, favorites, reader actions/notices, and accessibility labels. Changing the selector updates visible static and dynamic UI immediately.

- [ ] **Step 1: Add failing dictionary coverage assertions** that every catalog/reader interface key exists in Indonesian, Turkish, English, and Arabic.
- [ ] **Step 2: Run `node --test test/i18n.test.js`** and confirm the new catalog key-coverage assertions fail.
- [ ] **Step 3: Add human-written catalog and reader translations** to `src/i18n.js`; use source book/category strings unchanged and use the locale formatter for displayed counts.
- [ ] **Step 4: Wire static and dynamic catalog/reader text in `src/main.js`** to the shared translator, including search, empty states, reader labels/status, downloads, favorites, pagination, and accessible names. Rerender dynamic content after a locale change without resetting the user's search, filters, page, or reader state.
- [ ] **Step 5: Add narrowly scoped Arabic RTL layout rules in `src/style.css`** for the header, catalog filter/content layout, toolbar, and reader controls while leaving LTR layouts unchanged.
- [ ] **Step 6: Run `node --test test/i18n.test.js test/catalog.test.js`** and confirm translation coverage and catalog behavior pass.

### Task 4: Localize Dersler and its runtime states

**Files:**
- Modify: `src/i18n.js`
- Modify: `src/dersler.js`
- Modify: `dersler.html`
- Modify: `src/style.css`
- Modify: `test/i18n.test.js`
- Modify: `test/dersler-page.test.js`

**Interfaces:**
- Consumes: Task 2's shared locale API and Task 3's translation dictionary.
- Produces: Complete locale strings for lesson search/filtering, collections, video playback, offline storage, download and progress states, confirmation prompts, empty states, and accessibility labels. Course, collection, and lesson source names remain unchanged.

- [ ] **Step 1: Add failing coverage assertions** for all Dersler static and dynamic interface keys in all four locales, plus a page-level assertion that both HTML documents contain the language selector and load the shared locale module.
- [ ] **Step 2: Run `node --test test/i18n.test.js test/dersler-page.test.js`** and confirm coverage fails for untranslated Dersler UI.
- [ ] **Step 3: Add human-written Dersler translations** to `src/i18n.js`, retaining existing course/collection names and IDs as untranslated source metadata.
- [ ] **Step 4: Wire static HTML labels and every dynamic message/action in `src/dersler.js`** to the shared translator, including player errors, progress, offline save/delete, confirmation, counts, and Telegram actions. A locale change updates visible content without losing active filters or playback state.
- [ ] **Step 5: Add scoped RTL rules for the Dersler header, search/filter toolbar, course cards, player dialog, and media actions**; preserve the current mobile layout and touch targets.
- [ ] **Step 6: Run `node --test test/i18n.test.js test/dersler-page.test.js`** and confirm translation coverage and existing lesson behavior pass.

### Task 5: Update product truth and verify the full experience

**Files:**
- Modify: `PRODUCT.md`
- Modify: `README.md`
- Test: `test/catalog-exclusions.test.js`
- Test: `test/catalog.test.js`
- Test: `test/i18n.test.js`
- Test: `test/dersler-page.test.js`

**Interfaces:**
- Consumes: The final filtered catalog and all implemented locale strings.
- Produces: Documentation reflecting measured catalog counts, explicit exclusions, preservation of Drive sources, four supported UI locales, and unchanged source-name behavior.

- [ ] **Step 1: Update `PRODUCT.md` and `README.md`** with the actual post-filter catalog count and the exact boundary: 54 existing categories, all Kelas 1–12 entries, and only individually curated clearly unrelated titles; explain that source Drive files are unchanged and ambiguous titles are kept.
- [ ] **Step 2: Run `npm test`** and confirm the full existing and new test suite passes.
- [ ] **Step 3: Run `npm run build`** and confirm Vite produces a production build successfully.
- [ ] **Step 4: Verify the catalog, reader, and Dersler in Indonesian, Turkish, English, and Arabic at desktop and mobile widths.** Confirm Arabic RTL, readable original-language names, working locale persistence across navigation, and no broken controls, overflow, or regressions.
