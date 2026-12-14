# Maktabah Kitab Stitch Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the kitab catalog, Quran, Dersler, and Mutaalaa pages with the supplied Bright Duolingo Modern reference while preserving their existing features and improving book-cover art.

**Architecture:** Keep the existing vanilla JavaScript/Vite pages and their separate data and interaction modules. Use the existing design tokens and cover-art APIs, applying page-specific CSS where the pages differ; do not transplant static mockup markup or rewrite data flows.

**Tech Stack:** Vanilla JavaScript, CSS, Vite, Node.js built-in test runner, existing browser preview.

**Spec:** `docs/superpowers/specs/2026-12-01-maktabah-stitch-redesign-design.md`

## Global Constraints

- Align the four experiences to the supplied Bright Duolingo Modern design without forcing identical content layouts.
- Preserve each experience's existing catalog, reading, PDF, video, saved-item, language, and theme behaviors.
- Keep book-art generation local, lightweight, deterministic, and based on known title/subject data.
- Keep motion short and input-driven; prefer transform/opacity feedback, honor reduced-motion settings, and avoid image or animation dependencies.
- Do not replace application pages with static mockups or change catalog content, book sources, Quran text, translations, or lesson/video data.
- Do not invent book authors, religious text, ratings, progress, or unsupported metadata.
- Preserve all existing local edits; do not commit, push, deploy, clean, or discard user-owned changes.
- Retain touch targets of at least 44×44px, visible keyboard focus, and comfortable mobile layouts.

## Review Focus

- **Long or RTL titles:** Arabic and Turkish titles must remain legible and not distort the cover or card layout. Test a long Arabic title in the cover generator and inspect the Quran and study pages in RTL.
- **Narrow viewports:** At 360px and 390px, navigation, filters, and card actions must remain reachable without horizontal overflow. Test with the responsive audit script and browser preview.
- **Dark theme:** Subject accents and tactile button edges must retain readable contrast. Inspect all four pages in dark mode.
- **Reduced motion:** Press and card feedback must not animate when reduced motion is requested. Test the reduced-motion rule in the shared design-system checks.
- **Large lesson collections:** Opening a collection must continue to render only its current/near-visible lesson items rather than eagerly rebuilding every video card. Preserve and run the existing Dersler lazy-rendering tests.

---

### Task 1: Align shared design tokens and controls

**Files:**
- Modify: `src/redesign.css`
- Modify: `src/style.css`
- Modify: `index.html`
- Modify: `dersler.html`
- Modify: `public/mutaalaa-assets/mutaalaa-redesign.css`
- Test: `test/catalog-design-system.test.js`
- Test: `test/dersler-page.test.js`

**Interfaces:**
- Consumes: Existing `--mk-*` tokens, page navigation links, `.btn` and shared button-effect styles.
- Produces: Consistent color, typography, focus, touch, and press feedback across the HTML entry pages; no JavaScript API changes.

- [ ] **Step 1: Add failing design-system assertions** named `entry pages expose the same destinations in shared navigation` and `shared tactile controls retain focus and reduced-motion behavior`. Assert the existing catalog/Dersler destinations, 44px minimum control height, visible focus, and no press animation under reduced motion.
- [ ] **Step 2: Run the focused tests and verify the new assertions fail** for the missing or inconsistent shared rule, not because of a test setup error.

Run: `node --test test/catalog-design-system.test.js test/dersler-page.test.js`
Expected: FAIL on the new shared-design assertion(s).

- [ ] **Step 3: Update only the shared styles and page wiring needed** to use the established tokens and common button behavior. Preserve page-specific controls and language labels.
- [ ] **Step 4: Run the focused tests and verify they pass.**

Run: `node --test test/catalog-design-system.test.js test/dersler-page.test.js`
Expected: PASS.

### Task 2: Give book illustrations consistent dimensional form

**Files:**
- Modify: `src/coverArt.js`
- Modify: `public/mutaalaa-assets/study-covers.js`
- Modify: `src/redesign.css`
- Modify: `public/mutaalaa-assets/mutaalaa-redesign.css`
- Create: `test/cover-art.test.js`

**Interfaces:**
- Consumes: `bookCoverArt(book, index)`, `lessonCoverArt(title)`, and `heroBooksArt()` from `src/coverArt.js`; Mutaalaa card identifiers from `data-book-id`.
- Produces: Deterministic decorative SVG book art with recognizable cover, spine, page edge, and subject-appropriate color/motif; existing function signatures and card behavior remain unchanged.

- [ ] **Step 1: Write failing tests** named `book covers use subject colors and dimensional book layers`, `known book titles select deterministic motifs`, and `Arabic titles do not add fabricated cover text`. Assert that the generated SVG is stable for the same input, that distinct known subjects select their expected palette/motif, and that covers remain decorative.
- [ ] **Step 2: Run the new focused test and verify it fails** because the current illustration lacks the required dimensional/subject-specific form.

Run: `node --test test/cover-art.test.js`
Expected: FAIL on the missing cover-art behavior.

- [ ] **Step 3: Update the existing SVG generators and their cover styles** to add restrained perspective, spine/page depth, and title/subject-derived motifs without adding external assets or fabricated writing.
- [ ] **Step 4: Run the focused test and verify it passes.**

Run: `node --test test/cover-art.test.js`
Expected: PASS.

### Task 3: Bring the main kitab catalog into the shared system

**Files:**
- Modify: `src/main.js`
- Modify: `src/redesign.css`
- Modify: `src/style.css`
- Test: `test/catalog-page.test.js`
- Test: `test/catalog-design-system.test.js`

**Interfaces:**
- Consumes: Shared design tokens and `bookCoverArt(book, index)`.
- Produces: Main catalog presentation aligned with `katalog_kitab_desktop/code.html`, while `makeBookCard`, catalog search/filter/pagination, saved items, and PDF reader behavior remain intact.

- [ ] **Step 1: Add or refine a failing catalog presentation test** named `book cards use the shared cover and action treatment`. Assert the reference-aligned card proportions and tactile styles while retaining the existing search, save, and read-action assertions.
- [ ] **Step 2: Run the focused tests and confirm the new presentation expectation fails** while preserving existing behavior assertions.

Run: `node --test test/catalog-page.test.js test/catalog-design-system.test.js`
Expected: FAIL on the new visual contract.

- [ ] **Step 3: Compare the live catalog against the supplied Stitch mockup** and make the smallest targeted changes to catalog markup/styles; retain existing card event handlers and paging.
- [ ] **Step 4: Run the focused tests and verify they pass.**

Run: `node --test test/catalog-page.test.js test/catalog-design-system.test.js`
Expected: PASS.

### Task 4: Align the Quran catalog and reader controls

**Files:**
- Modify: `src/quran/quran.css`
- Modify: `src/quran/catalogView.js` only if a markup change is required by the reference
- Test: `test/quran-catalog-view.test.js`
- Test: `test/quran-domain.test.js`

**Interfaces:**
- Consumes: Existing Quran catalog and reader routes, navigation controls, translations, theme tokens, and saved-reading behavior.
- Produces: Quran catalog and reader controls visually consistent with the shared system without changing Quran text, page mapping, saved history, or navigation semantics.

- [ ] **Step 1: Add or refine a failing view test** named `Quran catalog controls use the shared touch and focus treatment`. Assert reference-aligned tab/control styles while retaining existing catalog tabs, reader actions, and route destinations.
- [ ] **Step 2: Run the focused tests and confirm the new expectation fails** for the intended missing visual contract.

Run: `node --test test/quran-catalog-view.test.js test/quran-domain.test.js`
Expected: FAIL on the new assertion.

- [ ] **Step 3: Update the Quran CSS and, only if necessary, the existing semantic markup** to match the supplied Quran reference and common touch/focus behavior.
- [ ] **Step 4: Run the focused tests and verify they pass.**

Run: `node --test test/quran-catalog-view.test.js test/quran-domain.test.js`
Expected: PASS.

### Task 5: Align Dersler collections and video actions

**Files:**
- Modify: `dersler.html`
- Modify: `src/dersler.js` only if the reference requires a markup or control correction
- Modify: `src/style.css`
- Modify: `src/redesign.css`
- Test: `test/dersler-page.test.js`
- Test: `test/dersler-saved-items.test.js`

**Interfaces:**
- Consumes: Existing course/video data, shared cover art, delegated collection controls, pagination, and lazy rendering.
- Produces: Reference-aligned lesson collections and responsive video actions without eager-rendering all lessons or changing playback/progress behavior.

- [ ] **Step 1: Add or refine a failing Dersler presentation assertion** named `video collections retain accessible controls and lazy rendering`. Assert reference-aligned collection controls and touch-size requirements; keep the existing tests for paging and rendering only expanded/near-visible lessons.
- [ ] **Step 2: Run the focused tests and verify the assertion fails** for the missing presentation behavior.

Run: `node --test test/dersler-page.test.js test/dersler-saved-items.test.js`
Expected: FAIL on the new assertion.

- [ ] **Step 3: Apply targeted page-specific styling and necessary semantic markup changes** while preserving collection disclosure, pagination, and lazy rendering.
- [ ] **Step 4: Run focused tests, including the existing lazy-rendering checks, and verify they pass.**

Run: `node --test test/dersler-page.test.js test/dersler-saved-items.test.js`
Expected: PASS.

### Task 6: Align the Mutaalaa page and cover bridge

**Files:**
- Modify: `public/mutaalaa.html` only if navigation wiring needs a correction
- Modify: `public/mutaalaa-assets/mutaalaa-redesign.css`
- Modify: `public/mutaalaa-assets/study-covers.js`
- Create: `test/mutaalaa-design.test.js`

**Interfaces:**
- Consumes: Existing prebuilt Mutaalaa bundle, `.book-card[data-book-id]`, shared page-navigation destinations, and the Mutaalaa cover generator.
- Produces: Stitch-aligned responsive Mutaalaa styling and book illustrations without rebuilding or changing the prebuilt study behavior.

- [ ] **Step 1: Write a failing test** named `Mutaalaa shell shares navigation, focus, motion, and cover styling`. Assert the static page's navigation destinations, visible focus, reduced-motion rules, and cover treatment.
- [ ] **Step 2: Run the focused test and verify it fails** for the missing rule(s).

Run: `node --test test/mutaalaa-design.test.js`
Expected: FAIL on the new assertion.

- [ ] **Step 3: Update the static page's bridge CSS and cover script** to match the shared tokens and dimensional book treatment; preserve the prebuilt bundle and existing interactions.
- [ ] **Step 4: Run the focused test and verify it passes.**

Run: `node --test test/mutaalaa-design.test.js`
Expected: PASS.

### Task 7: Verify the integrated four-page experience

**Files:**
- Test: Full existing Node test suite and production build.

**Interfaces:**
- Consumes: Updated four pages and the shared design system.
- Produces: Verified responsive, themed, navigable app; no new runtime API.

- [ ] **Step 1: Inspect all four pages in the browser** at 360px, 390px, 768px, and 1280px in light and dark themes; check for horizontal overflow, clipped controls, and inaccessible touch targets.
- [ ] **Step 2: Inspect the Arabic/RTL layout** on the Quran and Mutaalaa pages, then enable 4× CPU throttling and check that button press feedback appears immediately. Report the throttling check as unavailable if the browser tool cannot provide it.
- [ ] **Step 3: Exercise catalog navigation, search/filter, saved items, Quran catalog/reader controls, PDF opening, video playback/navigation, keyboard focus, and the browser console.**
- [ ] **Step 4: Run the full test suite.**

Run: `npm test`
Expected: All tests pass.

- [ ] **Step 5: Run the production build.**

Run: `npm run build`
Expected: Build exits successfully.

- [ ] **Step 6: Check the final diff for whitespace errors and confirm no unrelated user changes were modified.**

Run: `git diff --check`
Expected: No whitespace errors.
