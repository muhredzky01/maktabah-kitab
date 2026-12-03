# Maktabah Illustration System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Replace the abstract catalog artwork with the 2:3 title-bearing Kitab/Ders covers and four distinct 4:3 catalog heroes specified in the attached design document.

**Architecture:** Keep the existing vanilla JavaScript and DOM catalog builders. Extend `src/catalogArtwork.js` into the shared cover/hero mapping seam, add public SVG/WebP-ready assets under `public/images/illustrations`, and keep real item titles as sharp HTML text over the portrait cover face.

**Tech Stack:** Vanilla JavaScript ES modules, CSS, SVG assets, Node test runner, Vite.

**Spec:** `C:\Users\riski\.copilot\workspaces\3cc4df61-e8b9-418f-bd31-aa31fae49bca\attachments\f25bc3f3-720d-4cf5-80bd-ef784a58198e-design.md`

## Global Constraints

- Do not replace or rebuild existing catalog behavior, routes, data, search, filter, favorite, reader, or navigation.
- Preserve each real item title and add it visibly to the cover face.
- Use 2:3 portrait covers and 4:3 landscape heroes.
- Keep full artwork visible at 320, 360, 390, 768, 1024, and desktop widths.
- Use no artificial Arabic text, proprietary mascot, logo, watermark, or photo.
- Use CSS/SVG text and shapes only for dynamic titles and fallback assets.
- Mobile-first, with 44px controls and no horizontal overflow.
- Respect `prefers-reduced-motion: reduce`.

## Review Focus

- Long or RTL titles remain inside the cover face and do not overflow or shrink below readable mobile size.
- Ders lesson titles come unchanged from catalog data rather than generated labels.
- Missing image assets fall back to a complete CSS/SVG cover.
- Kitab, Dersler, Quran, and Hadith heroes do not expose wrong object illustrations or alter routes.
- Reduced-motion and mobile layouts preserve every existing button and navigation target.

---

### Task 1: Cover renderer and regression test

**Files:**
- Modify: `src/catalogArtwork.js`
- Modify: `src/redesign.css`
- Modify: `test/catalog-artwork.test.js`
- Modify: `test/catalog-page.test.js`
- Modify: `test/dersler-page.test.js`

- [ ] **Step 1:** Add failing assertions that the cover is 2:3, exposes the exact title text on the cover face, supports RTL, and does not mark the cover decorative when it carries item identity.
- [ ] **Step 2:** Run `node --test test/catalog-artwork.test.js test/catalog-page.test.js test/dersler-page.test.js`; verify it fails on the current tiny abstract cover.
- [ ] **Step 3:** Implement `createBookCover(document, { title, subjectId, kind = "kitab", author })` and `createDersCover(document, { title, subjectId })`. Kitab and Ders shares the 2:3 cover face; themes use emerald, ocean, sapphire, teal, plum, terracotta or lesson-green, lesson-blue, lesson-teal, lesson-coral, lesson-gold. The title is one HTML span in the front face and `dir="auto"`; it is not hardcoded or OCR text.
- [ ] **Step 4:** Replace the current cover CSS with a front face, slim spine, page edge, gold frame, bookmark, and subject motif. Mobile cover width is fit to the card; no `object-fit: cover`.
- [ ] **Step 5:** Run the three focused test files; expected all pass.

### Task 2: Hero assets and reusable mapping

**Files:**
- Create: `public/images/illustrations/hero/hero-katalog-kitab.svg`
- Create: `public/images/illustrations/hero/hero-dersler.svg`
- Create: `public/images/illustrations/hero/hero-al-quran.svg`
- Create: `public/images/illustrations/hero/hero-hadits.svg`
- Create/modify: `public/images/illustrations/covers/*.svg` if template fallbacks are needed
- Modify: `src/catalogArtwork.js`
- Modify: `test/catalog-artwork.test.js`
- Modify: `test/catalog-design-system.test.js`

- [ ] **Step 1:** Add failing assertions for a 4:3 hero mapping for `kitab`, `dersler`, `quran`, and `hadith`.
- [ ] **Step 2:** Run focused artwork tests; verify it fails before mapping/assets exist.
- [ ] **Step 3:** Add `CATALOG_HERO_ASSETS` and `createCatalogHeroArt(document, catalogId, options)` that renders an `<img>` with `alt=""` for decorative context or a meaningful catalog-specific alt when used as the primary catalog hero, fixed `width="1200"`/`height="900"` and `loading="lazy"` only when below the fold.
- [ ] **Step 4:** Add four SVG assets with rounded emerald 4:3 fields, gold frames, low-density Islamic geometry, and the exact objects named in the spec. Hadith is attached to current `subjectId`/hadis navigation without changing URLs.
- [ ] **Step 5:** Run focused artwork tests; expected all pass.

### Task 3: Kitab and Ders card integration

**Files:**
- Modify: `src/main.js`
- Modify: `src/dersler.js`
- Modify: `src/redesign.css`
- Modify: `test/catalog-page.test.js`
- Modify: `test/dersler-page.test.js`

- [ ] **Step 1:** Add failing tests requiring Kitab grid and subject-list cards to call `createBookCover` with `displayTitle`, and Ders cards to call `createDersCover` with the existing exact `contextTitle/cardTitle`.
- [ ] **Step 2:** Run focused tests and verify the integration assertions fail.
- [ ] **Step 3:** Integrate the cover renderer into `makeBookCard`, `makeBookListItem`, and `createCardThumbnail`; retain read/favorite/play/download labels and handlers unchanged.
- [ ] **Step 4:** Remove the current 76px/minimal list cover treatment and use the real 2:3 portrait cover in list and grid layouts. Keep category/status badges outside the cover.
- [ ] **Step 5:** Run the focused tests; expected all pass.

### Task 4: Catalog hero integration

**Files:**
- Modify: `src/main.js`
- Modify: `src/quran/catalogView.js`
- Modify: `src/dersler.js`
- Modify: `src/redesign.css`
- Modify: `src/quran/quran.css`
- Modify: `test/catalog-page.test.js`
- Modify: `test/quran-catalog-view.test.js`
- Modify: `test/dersler-page.test.js`

- [ ] **Step 1:** Add failing tests proving Kitab, Dersler, Quran, and Hadith resolve to distinct hero assets and existing hero copy/actions remain present.
- [ ] **Step 2:** Run focused tests and verify they fail.
- [ ] **Step 3:** Insert the reusable hero into the existing Kitab hero panel, Dersler hero, Quran catalog header, and Hadith cross-catalog/subject highlight. Keep copy and routes unchanged.
- [ ] **Step 4:** Constrain hero art to a 4:3 aspect-ratio container and vertically stack it behind or below CTA/copy on mobile. No object cropping.
- [ ] **Step 5:** Run the focused tests; expected all pass.

### Task 5: Mobile/desktop visual verification and build

**Files:**
- Verify changed files only; update CSS/test files only for regressions found.

- [ ] **Step 1:** Run `npm test`.
- [ ] **Step 2:** Run `npm run build`.
- [ ] **Step 3:** Start Vite preview and inspect 320, 360, 390, 768, 1024, and 1280 px in light/dark. Verify no horizontal overflow, no cover/hero crop, and full titles are visible.
- [ ] **Step 4:** Verify Kitab, Dersler, Quran, and Hadith navigation and all read/favorite/play controls in browser.
- [ ] **Step 5:** Record any unresolved asset or browser limitation explicitly; do not claim visual states that were not actually checked.
