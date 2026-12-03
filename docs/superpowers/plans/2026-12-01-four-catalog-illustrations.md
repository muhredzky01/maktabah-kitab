# Four-Catalog Illustrations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add lightweight, title-aware 3D covers and distinct, mobile-first hero illustrations across Kitab, Al-Qur'an, Dersler, and Belajar while preserving existing behavior.

**Architecture:** Add a shared DOM renderer for Kitab covers and catalog hero motifs, then integrate it into the Kitab, Quran, and Dersler entry points. Use the existing standalone Mutaalaa stylesheet for Belajar, and extend semantic color tokens in both visual systems so all four pages share bright green with balanced subject accents.

**Tech Stack:** Vanilla JavaScript ES modules, CSS custom properties, Node.js built-in test runner, Vite.

**Spec:** `docs/superpowers/specs/2026-12-01-four-catalog-illustrations-design.md`

## Global Constraints

- Preserve existing navigation, reading, video, saved-item, and filtering behavior.
- Keep all titles and existing actions visible and usable; do not crop content in covers or rely on hover for meaning.
- Verify 360, 390, and 430 px before tablet/desktop widths; no horizontal overflow.
- Use CSS shapes without large images, blur/backdrop filters, or continuous decorative animation; respect reduced motion, visible keyboard focus, 44 px touch targets, and light/dark contrast.
- Do not add item metadata, external image dependencies, or new catalog features.
- Do not commit, push, or deploy as part of this implementation.

## Review Focus

- Long, Arabic, or RTL titles must remain legible on narrow screens — Task 1 asserts a long Arabic title is retained as text; Tasks 1 and 3 check cover layout, then Task 5 visually checks for clipping at mobile widths.
- Unknown or missing subject identifiers must still render a deterministic cover — pinned by the fallback-palette unit test in Task 1.
- Dark-theme cover and hero accents must preserve text/CTA contrast — pinned by token/style tests in Tasks 1 and 4 and checked in Task 5.
- Video artwork must not intercept or remove pointer/keyboard play activation — pinned by the Dersler interaction test in Task 3.
- Hero artwork must not cause horizontal overflow or displace essential controls at mobile widths — checked for each catalog in Task 5.

---

### Task 1: Shared artwork renderer and Kitab catalog

**Files:**
- Create: `src/catalogArtwork.js`
- Modify: `src/main.js` — Kitab grid/list item builders and Kitab hero
- Modify: `src/style.css`, `src/redesign.css` — shared semantic palette and artwork styles
- Modify: `DESIGN.md` — current brand color guidance
- Create: `test/catalog-artwork.test.js`
- Modify: `test/catalog-page.test.js`, `test/catalog-design-system.test.js`

**Interfaces:**
- Produces `createBookCover(document, { title, subjectId })`, returning a decorative DOM element with the supplied title and a deterministic subject palette. Normalize a non-empty ID, select one of the shared green/sage/honey/teal tokens using a stable FNV-1a hash, and use green when the ID is absent.
- Produces `createCatalogHeroArt(document, catalogId)`, where `catalogId` is one of `"kitab"`, `"quran"`, or `"dersler"` and the returned artwork is decorative and catalog-specific.
- Kitab grid and list views use the same cover renderer; existing read/save actions and card semantics remain unchanged.

- [ ] **Step 1: Write failing renderer and Kitab integration tests**
  - In `test/catalog-artwork.test.js`, verify supplied title text is retained, art is marked decorative, the same subject ID always selects the same palette, and a missing ID selects green.
  - In `test/catalog-page.test.js`, replace the obsolete “no book covers” assertion with checks that both grid and list items show the real title while read/save actions still work.
  - In `test/catalog-design-system.test.js`, assert the shared bright-green, sage, honey, and teal tokens remain distinct and large hero surfaces do not become dark color washes.

- [ ] **Step 2: Run focused tests and verify the new expectations fail**

  Run: `node --test test/catalog-artwork.test.js test/catalog-page.test.js test/catalog-design-system.test.js`

  Expected: renderer tests fail because the module is absent; Kitab integration and palette assertions fail against the old no-cover/all-green behavior.

- [ ] **Step 3: Implement the shared artwork renderer and Kitab integration**
  - Add the two exported functions to `src/catalogArtwork.js`; use existing displayed title/category data, safe text nodes, and CSS-built decorative layers.
  - Add covers to `makeBookCard` and `makeBookListItem`, plus the Kitab hero panel; retain existing card actions and accessible labels.
  - Extend semantic tokens and styles for bright green and balanced sage/honey/teal accents; use those tokens instead of mapping every accent alias to green. Keep large surfaces light and calm and preserve contrast-safe CTA colors.
  - Update `DESIGN.md` to describe bright green as the shared identity and sage/honey/teal as balanced accents.

- [ ] **Step 4: Run focused tests and verify they pass**

  Run: `node --test test/catalog-artwork.test.js test/catalog-page.test.js test/catalog-design-system.test.js`

  Expected: PASS, including fallback behavior and existing Kitab actions.

### Task 2: Al-Qur'an catalog hero

**Files:**
- Modify: `src/quran/catalogView.js`
- Modify: `src/quran/quran.css`
- Modify: `test/quran-catalog-view.test.js`

**Interfaces:**
- Consumes `createCatalogHeroArt(document, "quran")` from Task 1.
- The Quran header retains its title, description, and navigation actions; the new illustration is decorative.

- [ ] **Step 1: Add a failing header test**
  - In `test/quran-catalog-view.test.js`, verify the Quran header contains its own decorative hero art and still exposes the existing navigation actions.

- [ ] **Step 2: Run the focused test and verify it fails**

  Run: `node --test test/quran-catalog-view.test.js`

  Expected: FAIL because the header has no hero artwork.

- [ ] **Step 3: Add the Quran hero motif**
  - Insert the shared `"quran"` artwork into the catalog header and style it with the Quran-specific page/open-mushaf motif.
  - Keep the existing Surah covers, header hierarchy, and controls intact; constrain the artwork at narrow widths.

- [ ] **Step 4: Run the focused test and verify it passes**

  Run: `node --test test/quran-catalog-view.test.js`

  Expected: PASS with all pre-existing Quran catalog behavior preserved.

### Task 3: Dersler video covers and hero

**Files:**
- Modify: `src/dersler.js`
- Modify: `dersler.html` only if a hero insertion point is required
- Modify: `src/redesign.css`
- Modify: `test/dersler-page.test.js`

**Interfaces:**
- Consumes `createBookCover(document, { title, subjectId })` for video thumbnails and `createCatalogHeroArt(document, "dersler")` for the hero.
- Existing thumbnail role, pointer activation, keyboard activation, and play affordance remain unchanged.

- [ ] **Step 1: Add failing video/hero tests**
  - In `test/dersler-page.test.js`, verify video thumbnails display their real title and subject artwork while preserving the play affordance, button role, and keyboard activation.
  - Verify the Dersler hero contains decorative Dersler-specific artwork.

- [ ] **Step 2: Run the focused test and verify the new assertions fail**

  Run: `node --test test/dersler-page.test.js`

  Expected: FAIL for absent covers/hero artwork; existing playback assertions remain the baseline.

- [ ] **Step 3: Integrate shared artwork without changing activation behavior**
  - Add the cover inside the existing thumbnail DOM and preserve its current event handlers and accessible role.
  - Add the Dersler hero motif, using existing lesson/category metadata for accents and the shared token set.
  - Keep title text readable and the play control visually prominent in grid and narrow layouts.

- [ ] **Step 4: Run the focused test and verify it passes**

  Run: `node --test test/dersler-page.test.js`

  Expected: PASS, including pointer and keyboard playback checks.

### Task 4: Belajar hero artwork

**Files:**
- Modify: `public/mutaalaa-assets/mutaalaa-redesign.css`
- Modify: `test/mutaalaa-design.test.js`

**Interfaces:**
- Uses the existing standalone Belajar hero structure; no bundle JavaScript or item-level cover is introduced.
- Adds the same semantic accent values and a decorative CSS-built hero motif, with no external assets.

- [ ] **Step 1: Add a failing Belajar styling test**
  - In `test/mutaalaa-design.test.js`, verify the hero receives the Belajar-specific motif and shared accent palette while preserving the existing no-item-cover constraint.
  - Verify reduced-motion styling suppresses any nonessential transition or motion.

- [ ] **Step 2: Run the focused test and verify it fails**

  Run: `node --test test/mutaalaa-design.test.js`

  Expected: FAIL because the current standalone hero has no catalog-specific artwork styles.

- [ ] **Step 3: Style the existing hero through its CSS seam**
  - Add a small CSS-built layered-book/study motif and semantic accent tokens to the standalone redesign stylesheet.
  - Keep the hero title and primary content readable, avoid layout shifts, and provide light/dark and reduced-motion behavior.

- [ ] **Step 4: Run the focused test and verify it passes**

  Run: `node --test test/mutaalaa-design.test.js`

  Expected: PASS without modifying or rebuilding the standalone bundle.

### Task 5: Full regression and mobile-first visual verification

**Files:**
- Verify all files changed in Tasks 1–4; make only task-scoped corrections if checks expose regressions.

- [ ] **Step 1: Run the full test suite**

  Run: `npm test`

  Expected: all tests pass.

- [ ] **Step 2: Run the production build**

  Run: `npm run build`

  Expected: Vite completes successfully and emits no new build errors.

- [ ] **Step 3: Verify browser layouts in mobile-first order**
  - Start the Vite preview and inspect Kitab, Al-Qur'an, Dersler, and Belajar at 360, 390, and 430 px first; then 768 and 1280 px.
  - Check light and dark themes, long/Arabic titles, no horizontal overflow, visible controls, and no new console errors.
  - Check CTA/text contrast, the Dersler play interaction, and `prefers-reduced-motion`.

- [ ] **Step 4: Record only unresolved blockers**
  - If a viewport, theme, or interaction cannot be verified in the available browser, report the exact limitation; do not claim it passed.
