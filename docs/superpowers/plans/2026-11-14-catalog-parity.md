# Maktabah Kitab Catalog Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring Kitab, Dersler, and Belajar close to feature and visual parity while preserving Belajar's existing compiled app and page identity.

**Architecture:** Keep the existing vanilla JavaScript/Vite pages. Align Kitab/Dersler through shared CSS tokens and a shared local theme preference, add URL-based search/saved handoff, extend the Belajar bridge with an additive catalog menu, and add local saved/recent-item affordances to the source-controlled pages. Keep the Dersiam bundle and stylesheet byte-identical.

**Tech Stack:** Vite, vanilla JavaScript, CSS, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-14-catalog-parity-design.md`

## Global Constraints

- “Belajar's current visual identity and layout are the reference and must not be changed.”
- “Light/dark appearance must remain available across all three catalogs; Kitab and Dersler share a device-local preference, while Belajar retains its existing theme control.”
- “Keep those two files byte-identical.”
- “Keep new saved/progress data in the current browser/device; do not add accounts, server persistence, or cross-device synchronization.”
- “Use the existing vanilla JavaScript/CSS/Vite setup; add no framework or dependency.”
- “Do not alter source data or fabricate learning material.”

## Review Focus

- Encoded, empty, or unknown search/saved URL parameters must not break rendering or create unsafe links; test `readCatalogRouteState` and both page integrations.
- Invalid theme values must fall back safely, and theme persistence failures must be surfaced without preventing page use; cover the preference store and both header controls.
- Malformed local storage or unknown item IDs must not crash a catalog or corrupt unrelated saved records; test that storage helpers report invalid data and their page integrations surface an accessible warning.
- Repeated Belajar header mounts must not duplicate navigation or search controls, and query handoff must encode special characters; cover the bridge's mocked-DOM test.
- Narrow mobile and RTL layouts must retain readable, reachable navigation and controls; verify the responsive CSS and manually inspect both breakpoints.
- Favoriting an unavailable video/PDF must not make it playable or downloadable; test favorite state separately from media availability.

---

### Task 1: Align shared catalog design tokens and theme

**Files:**
- Modify: `src/style.css`
- Modify: `index.html`
- Modify: `dersler.html`
- Modify: `src/main.js`
- Modify: `src/dersler.js`
- Modify: `src/i18n.js`
- Modify: `DESIGN.md`
- Create: `src/themePreference.js`
- Create: `src/themeToggle.js`
- Test: `test/catalog-design-system.test.js`
- Test: `test/theme-preference.test.js`
- Test: `test/theme-toggle.test.js`

**Interfaces:**
- Consumes: Belajar's existing palette and type tokens documented in the approved spec.
- Produces: Shared `src/style.css` light/dark variables mapped to Belajar's palette; controls use `12px`, `16px`, and `22px` radii with a `0 4px 0 var(--edge)` raised edge. `createThemePreferenceStore({ storage }) -> { get(), set(theme) }` persists Kitab/Dersler theme under `maktabah-theme-v1`; `bindThemeToggle(...)` applies, announces, and labels the shared toggle.

- [x] **Step 1: Add failing design-token tests**

Create `test/catalog-design-system.test.js` to assert the shared light/dark palettes, raised-control/radius tokens, Plus Jakarta Sans and Amiri font declarations, font links, and theme controls on both Maktabah entry pages. Create `test/theme-preference.test.js` for light default, persisted dark preference, invalid theme rejection, and surfaced storage failures. Create `test/theme-toggle.test.js` for toggle state, persistence, locale-label refresh, and continued session use when persistence fails.

- [x] **Step 2: Run the targeted test and verify it fails**

Run: `node --test test/catalog-design-system.test.js test/theme-preference.test.js test/theme-toggle.test.js`
Expected: FAIL because the shared tokens, theme control, and preference store do not exist yet.

- [x] **Step 3: Map Kitab/Dersler styles to Belajar's tokens**

Update root light/dark variables in `src/style.css` from Belajar's existing palette, map shared controls to the radius/edge values, and update the Google Fonts links in `index.html` and `dersler.html`. Add a translated theme toggle to the Kitab and Dersler headers, backed by the shared preference store/controller; do not change Belajar's separate theme control or compiled assets. Keep page structures and content unchanged. Update `DESIGN.md` to describe the shared system and page-specific variations.

- [x] **Step 4: Run design and related page tests**

Run: `node --test test/catalog-design-system.test.js test/theme-preference.test.js test/theme-toggle.test.js test/catalog-page.test.js test/dersler-page.test.js`
Expected: PASS; existing reduced-motion, touch, RTL, and responsive-layout assertions remain intact.

### Task 2: Add cross-catalog search and saved-item handoff

**Files:**
- Create: `src/catalogRouteState.js`
- Modify: `src/main.js`
- Modify: `src/dersler.js`
- Modify: `public/mutaalaa-assets/maktabah-link.js`
- Modify: `test/mutaalaa-navigation.test.js`
- Test: `test/catalog-route-state.test.js`

**Interfaces:**
- Consumes: Existing Kitab and Dersler search inputs, Kitab favorites (`maktabah-favorites`), existing `/mutaalaa.html` bridge hook (`#header-bar .header-tools`).
- Produces: `readCatalogRouteState(search: string) -> { query: string, savedOnly: boolean }` and `buildCatalogRouteUrl(location, state) -> string`; `?q=` initializes search on Kitab/Dersler and `?saved=1` opens their saved views; the Belajar bridge exposes direct catalog links, saved-view links, and a search handoff form for Kitab or Dersler.

- [x] **Step 1: Add failing route-state tests**

Create `test/catalog-route-state.test.js` with cases for an encoded query, no query, `saved=1`, an unrelated or invalid saved value, and URL generation that preserves unrelated parameters/hash while correctly encoding a changed query.

- [x] **Step 2: Run the route-state test and verify it fails**

Run: `node --test test/catalog-route-state.test.js`
Expected: FAIL because `src/catalogRouteState.js` does not exist.

- [x] **Step 3: Implement route-state parsing and URL generation**

Parse with `URLSearchParams`; return an empty query when `q` is absent and enable saved-only mode only when `saved` equals `"1"`. `buildCatalogRouteUrl` must update only `q` and `saved`, preserving unrelated parameters and the hash.

- [x] **Step 4: Wire route state into Kitab and Dersler**

Initialize each page's search input from `q`; initialize Kitab favorites-only mode from `saved=1`. Initialize Dersler saved-only mode from the same parameter, to be backed by its favorites store in Task 3. Keep the URL synchronized with search and saved-filter changes; reset must remove only `q` and `saved`, preserving unrelated parameters/hash and existing language selection.

- [x] **Step 5: Extend the Belajar bridge**

Keep the existing Maktabah return link. Add a single idempotent menu in `#header-bar .header-tools` with direct links to Kitab/Dersler and saved views, plus a search form that routes the entered query to the selected catalog using `URLSearchParams`. Do not read or modify Belajar's private bundle state.

- [x] **Step 6: Extend bridge and page tests**

Update `test/mutaalaa-navigation.test.js` to assert one menu after repeated observer callbacks, direct links, saved-view links, and correctly encoded search handoff. Assert that the Belajar bundle/style hash test remains unchanged and passing.

- [x] **Step 7: Run focused route and navigation tests**

Run: `node --test test/catalog-route-state.test.js test/mutaalaa-navigation.test.js test/mutaalaa-page.test.js`
Expected: PASS, including unchanged compiled bundle/style hashes.

### Task 3: Add local saved and resume affordances

**Files:**
- Create: `src/readingHistory.js`
- Create: `src/derslerFavorites.js`
- Modify: `src/main.js`
- Modify: `src/dersler.js`
- Modify: `dersler.html`
- Modify: `src/i18n.js`
- Modify: `src/style.css`
- Test: `test/reading-history.test.js`
- Test: `test/dersler-favorites.test.js`
- Modify: `test/dersler-page.test.js`

**Interfaces:**
- Consumes: `readCatalogRouteState`, existing book IDs, existing video IDs, Mektubat keys (`mektubat:${file.key}`), and Telegram resource IDs (`telegram-N`).
- Produces:
  - `createReadingHistoryStore({ books, storage }) -> { list(), recordOpen(book), remove(bookId) }`, using local key `maktabah-reading-history-v1`, retaining the 20 most-recent book opens and showing the latest 3 as reopen actions.
  - `createDerslerFavoritesStore({ itemIds, storage }) -> { list(), has(id), toggle(id) }`, using local key `maktabah-dersler-favorites-v1`, for video lessons, Mektubat PDFs, and Telegram resources.
  - A translated saved-only filter and per-item favorite controls in Dersler. Favorite state remains distinct from offline-download state.

- [x] **Step 1: Add failing reading-history store tests**

Create `test/reading-history.test.js` to cover recording/reordering, maximum 20 records, reopening/removing by known ID, descriptive errors for malformed stored JSON, and ignoring unknown book IDs.

- [x] **Step 2: Run the reading-history test and verify it fails**

Run: `node --test test/reading-history.test.js`
Expected: FAIL because the history store does not exist.

- [x] **Step 3: Implement `createReadingHistoryStore({ books, storage })`**

Follow the validation/error-handling style of `src/videoProgress.js`; allow only IDs from the current catalog and preserve up to 20 newest records. Surface read/write failures through the existing catalog status/toast rather than silently presenting a successful save.

- [x] **Step 4: Add failing Dersler-favorites store tests**

Create `test/dersler-favorites.test.js` to cover toggle/list/has, unknown IDs, and descriptive errors for malformed stored JSON without conflating favorites with offline files.

- [x] **Step 5: Run the favorites test and verify it fails**

Run: `node --test test/dersler-favorites.test.js`
Expected: FAIL because the Dersler favorites store does not exist.

- [x] **Step 6: Implement `createDerslerFavoritesStore({ itemIds, storage })`**

Validate against the stable IDs for Emsile/course lessons, Mektubat files, and Telegram resources; use the exact key `maktabah-dersler-favorites-v1`. Surface read/write failures through the existing Dersler status/announcement pattern.

- [x] **Step 7: Integrate recent books and Dersler favorites**

Record a book when `openReader(book)` runs; render the three most recent valid books with reopen/remove actions. Add a translated Dersler saved toggle and favorite controls to video, PDF, and Telegram items; apply saved-only filtering in combination with the existing search and category filters. Add Indonesian, Turkish, English, and Arabic strings and accessible labels.

- [x] **Step 8: Run focused storage and catalog tests**

Run: `node --test test/reading-history.test.js test/dersler-favorites.test.js test/catalog-page.test.js test/dersler-page.test.js`
Expected: PASS; favorites do not change playback/download availability, and existing pagination/filter behavior remains intact.

### Task 4: Verify integrated routes and production output

**Files:**
- Modify: `test/mutaalaa-navigation.test.js` if integration assertions need final selectors
- Modify: `test/catalog-page.test.js` and `test/dersler-page.test.js` only for regression coverage

**Interfaces:**
- Consumes: Completed design tokens, route handoff, reading history, Dersler favorites, and Belajar bridge.
- Produces: Verified source changes without changes to the Belajar compiled bundle or style.

- [x] **Step 1: Run focused cross-catalog tests**

Run: `node --test test/catalog-design-system.test.js test/theme-preference.test.js test/theme-toggle.test.js test/catalog-route-state.test.js test/reading-history.test.js test/dersler-favorites.test.js test/catalog-page.test.js test/dersler-page.test.js test/mutaalaa-navigation.test.js test/mutaalaa-page.test.js`
Expected: PASS.

- [x] **Step 2: Run the production build**

Run: `npm run build`
Expected: Vite completes successfully and `/mutaalaa.html` plus its local assets are present in `dist`.

- [x] **Step 3: Verify browser behavior**

Open `/index.html`, `/dersler.html`, and `/mutaalaa.html` at desktop and narrow mobile widths. Verify navigation, search handoff, saved views, reading-history reopen, video/PDF favorites, existing PDF/video actions, keyboard focus, and RTL layout. Confirm that Mutaalaa's study/read/exam flows still work and the browser console has no new errors.

- [x] **Step 4: Confirm bundle preservation and document remaining gaps**

Browser verification performed on desktop for Kitab reading-history creation/removal, Dersler PDF/video/Telegram favorites and saved-only filtering, and Belajar query handoff into Dersler with encoded Arabic and punctuation. Responsive CSS and RTL behavior are covered by existing automated assertions; no device/CPU/network emulation was run.

Run: `node --test test/mutaalaa-page.test.js`
Expected: PASS with the existing SHA-256 values. Report any feature that could not be integrated safely because Belajar is compiled-only; do not claim exact parity.
