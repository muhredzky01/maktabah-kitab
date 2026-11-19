# Maktabah Quran Catalog Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate Quran catalog-level saves with the shared saved-item store and remove mobile clipping while preserving Quran-specific bookmarks, text, and reading position.

**Architecture:** Adapt surah/juz catalog actions to the shared typed store; retain ayah bookmarks and reading position in `src/quran/storage.js`. Keep Quran-specific discovery and reader controls.

**Tech Stack:** Vanilla JavaScript ES modules, existing Quran static data client and CSS, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-18-maktabah-catalog-standardization-design.md`

## Global Constraints

- Use the current Maktabah shell, tokens, localization, and PDF reader where compatible; add no dependency.
- Quran surah/juz saves are catalog items; individual ayah bookmarks remain separate and do not inflate the global count.
- Do not change any Arabic Quran or translation text.
- Preserve current Quran URLs, locale/theme behavior, and exact saved reading position.
- Do not generate or deploy data; do not render OCR text as PDF.

## Review Focus

- Ayah bookmarks must not enter the shared catalog count; test separate Quran bookmark and catalog-save keys.
- Invalid/missing surah or juz records must not fabricate a saved card; test stale IDs resolve to no item.
- Long Arabic names and RTL text must remain keyboard-operable and within the viewport; verify at 390x844.
- Loading/error/empty states must remain distinct; test `getQuranCatalogStatus` for loading, unavailable, error, and empty.
- Resume must return to the stored surah/ayah, not a guessed percentage; test exact verse restoration.

---

### Task 1: Save Quran catalog entries

**Files:**
- Modify: `src/quran/catalogView.js`
- Modify: `src/quran/main.js`
- Modify: `src/quran/storage.js`
- Test: `test/quran-saved-items.test.js`

**Interfaces:**
- Consumes: `listSavedItems`, `isSavedItem`, and `setSavedItem` from `src/savedItems.js`.
- Produces: stable `quran-surah` and `quran-juz` saved records keyed by existing numeric IDs; ayah bookmarks remain in their current namespace.

- [ ] **Step 1: Add failing tests** `quran_catalog_save_uses_surah_or_juz_id`, `quran_ayah_bookmark_does_not_change_catalog_count`, and `stale_saved_quran_id_is_not_fabricated`.
- [ ] **Step 2: Run `node --test test/quran-saved-items.test.js`** and confirm the new save behavior is absent.
- [ ] **Step 3: Add accessible save/unsave controls** to existing surah/juz entries and bind them to the shared store without changing text data or reader routes.
- [ ] **Step 4: Run focused tests, `npm test`, and `npm run build`**; verify existing bookmark and resume tests remain intact.

### Task 2: Quran responsive parity

**Files:**
- Modify: `src/quran/quran.css`
- Test: `test/quran-saved-items.test.js`

**Interfaces:**
- Consumes: the shared save state and existing Quran catalog status model.
- Produces: Quran catalog controls that fit a 390px viewport without horizontal overflow.

- [ ] **Step 1: Verify query + tab/place filtering, clearing the query, and loading/error/empty states; record `scrollWidth` versus `clientWidth` at 390x844.**
- [ ] **Step 2: Align the placement and feedback of search, relevant filters, reset, saved state, and results with Kitab using existing tokens; adjust only existing responsive rules** for navigation and controls, retaining RTL, focus visibility, and 44px touch targets.
- [ ] **Step 3: Capture and inspect 1280x900 and 390x844 screenshots**, confirm `scrollWidth <= clientWidth`, and repeat the filter/state checks.
- [ ] **Step 4: Run `node --test test/quran-saved-items.test.js`, `npm test`, and `npm run build`; test CPU 4x and slow network when the browser supports throttling, otherwise record the limitation.**

## Execution order

Start after the saved-item foundation plan. Complete Task 1 before Task 2; retain all Quran-only bookmark and reader behavior.
