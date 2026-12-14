# Simpler Catalog Visuals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify the four catalog interfaces around the Al-Qur’an catalog’s green-and-white visual language and remove decorative 3D book artwork from Kitab, Dersler, and Belajar.

**Architecture:** Keep the existing page modules and CSS architecture. Remove art at its render/injection points, flatten button treatments in each catalog’s current stylesheet, and retain every existing action and accessible control.

**Tech Stack:** Vanilla JavaScript, CSS, Node.js built-in test runner, Vite.

**Spec:** `docs/superpowers/specs/2026-12-01-simpler-catalog-visuals-design.md`

## Global Constraints

- Keep catalog content, navigation, reading/video actions, and saved-state behavior intact.
- Keep the Al-Qur’an catalog as the visual reference; simplify controls across all four catalogs.
- Keep useful labels and information hierarchy.
- Do not replace removed artwork with new illustrations.
- Preserve keyboard focus, accessible names, touch targets, responsive layouts, dark mode, and reduced-motion behavior.
- Do not add dependencies or commit changes.

## Review Focus

- A removed cover must not remove the only way to open a book, video, or collection; retain and test the existing action controls.
- At 360px mobile width, simplified controls must remain reachable and avoid horizontal overflow; verify the mobile layout and 44px target floor.
- Dark-mode overrides must retain readable contrast after the shared palette and button changes; inspect all four catalogs in both themes.
- Keyboard users must retain visible focus and working navigation after markup/art removal; assert focus styling and inspect key actions.
- Old, more-specific styles must not restore raised shadows or 3D transforms; test the final computed visual rules and inspect rendered pages.

---

### Task 1: Flatten catalog buttons

**Files:**
- Modify: `src/redesign.css`
- Modify: `src/quran/quran.css`
- Modify: `public/mutaalaa-assets/mutaalaa-redesign.css`
- Modify: `public/maktabah-assets/button-effects.css`
- Test: `test/catalog-design-system.test.js`
- Test: `test/dersler-page.test.js`
- Test: `test/quran-catalog-view.test.js`
- Test: `test/mutaalaa-design.test.js`

**Interfaces:**
- Consumes: Existing `.btn`, `.quran-btn`, `.neu-button`, and `.maktabah-sound-toggle` controls.
- Produces: Flat, consistent controls with existing actions and states; interactive targets remain at least 44px and retain visible focus.

- [ ] **Step 1: Add failing assertions** for flat button styles, retained 44px controls, visible focus, and reduced-motion support in the listed tests.
- [ ] **Step 2: Run the focused tests** with `node --test test/catalog-design-system.test.js test/dersler-page.test.js test/quran-catalog-view.test.js test/mutaalaa-design.test.js`; confirm failures identify the current raised/3D styling.
- [ ] **Step 3: Simplify button styles** in the existing shared, Quran, Mutaalaa, and sound-toggle rules. Remove thick lower lips and press/hover translations; use subtle color/border feedback without changing labels or state behavior.
- [ ] **Step 4: Rerun the focused tests** with the same command; expect all pass.

### Task 2: Remove Kitab and Dersler book artwork

**Files:**
- Modify: `src/main.js`
- Modify: `src/dersler.js`
- Modify: `dersler.html`
- Modify: `src/redesign.css`
- Modify: `src/style.css`
- Delete when unused: `src/coverArt.js`
- Test: `test/catalog-page.test.js`
- Test: `test/dersler-page.test.js`
- Delete when unused: `test/cover-art.test.js`

**Interfaces:**
- Consumes: Existing Kitab card and Dersler collection builders and their current read, favorite, video, and collection actions.
- Produces: No decorative book illustration in Kitab or Dersler; retain text, collection metadata, and functional actions with green/white catalog styling.

- [ ] **Step 1: Add failing assertions** that Kitab and Dersler no longer render or inject book artwork, while Kitab read/favorite actions and Dersler collection/video actions remain present.
- [ ] **Step 2: Run the focused tests** with `node --test test/catalog-page.test.js test/dersler-page.test.js test/cover-art.test.js`; confirm failures are only the expected artwork assertions.
- [ ] **Step 3: Remove art renderers and empty art slots** from Kitab’s hero/cards and Dersler’ hero, static collection, and generated collections. Delete the shared art helper and its test once no callers remain; simplify the corresponding page styles to match the Quran green/white surfaces.
- [ ] **Step 4: Rerun the focused tests** with `node --test test/catalog-page.test.js test/dersler-page.test.js`; expect all pass.

### Task 3: Remove Belajar book artwork and verify the whole site

**Files:**
- Modify: `public/mutaalaa.html`
- Modify: `public/mutaalaa-assets/mutaalaa-redesign.css`
- Delete: `public/mutaalaa-assets/study-covers.js`
- Test: `test/mutaalaa-design.test.js`
- Test: `test/catalog-design-system.test.js`

**Interfaces:**
- Consumes: Existing Belajar cards, navigation, save controls, and simplified `.neu-button` styles from Task 1.
- Produces: Belajar cards without injected SVG book covers, preserving card content and every existing action.

- [ ] **Step 1: Add failing assertions** that the Belajar page does not load or inject study cover artwork and that save/read actions and mobile navigation remain.
- [ ] **Step 2: Run the focused tests** with `node --test test/mutaalaa-design.test.js test/catalog-design-system.test.js`; confirm the cover-injection assertions fail.
- [ ] **Step 3: Remove the cover script reference and cover-band CSS**, then delete the unused SVG cover generator.
- [ ] **Step 4: Run the full suite and build** with `npm test` and `npm run build`; expect zero test failures and a successful production build.
- [ ] **Step 5: Inspect all four catalogs** at 360px and 1280px in light and dark themes. Confirm no horizontal overflow, no 3D book artwork, visible focus, and working primary controls.
