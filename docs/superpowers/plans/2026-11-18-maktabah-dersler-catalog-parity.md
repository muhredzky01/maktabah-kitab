# Maktabah Dersler Catalog Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate Dersler catalog saves with the shared saved-item count and fix responsive clipping without changing video, PDF, download, or progress behavior.

**Architecture:** Adapt existing Dersler favorites to shared `dersler-item` records and preserve legacy favorites as a non-destructive read source. Keep video progress and offline storage separate.

**Tech Stack:** Vanilla JavaScript ES modules, existing Vite shell/CSS, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-18-maktabah-catalog-standardization-design.md`

## Global Constraints

- Use current Maktabah tokens/components and add no UI dependency.
- Keep saved catalog entries distinct from offline media, download state, and video progress.
- Do not fabricate progress percentages or metadata.
- Preserve all 368 video entries, 479 PDFs, five collections, current routes, and existing downloads.
- Do not deploy.

## Review Focus

- Same content ID in different media types must remain unique; test namespaced video/PDF/collection IDs.
- Legacy lesson favorites must remain visible after adaptation; test non-destructive import.
- Offline save state must not be mistaken for catalog saved state; test independent stores.
- Missing media must not create broken or fabricated save actions; test unavailable media metadata.
- Long category names and narrow screens must not cause horizontal overflow; verify at 390x844.

---

### Task 1: Shared saves for Dersler

**Files:**
- Modify: `src/dersler.js`
- Modify: `src/derslerFavorites.js`
- Test: `test/dersler-saved-items.test.js`

**Interfaces:**
- Consumes: `listSavedItems`, `isSavedItem`, and `setSavedItem` from `src/savedItems.js`.
- Produces: `dersler-item` IDs derived from existing stable media/collection identifiers; global saved count includes these catalog items.

- [ ] **Step 1: Add failing tests** `dersler_save_uses_stable_item_id`, `legacy_dersler_favorites_remain_visible`, and `offline_state_does_not_change_saved_count`.
- [ ] **Step 2: Run `node --test test/dersler-saved-items.test.js`** and confirm the shared-store assertions fail.
- [ ] **Step 3: Adapt save/unsave controls** to the shared store; preserve existing favorite/offline/progress records until migration behavior is verified.
- [ ] **Step 4: Run `node --test test/dersler-saved-items.test.js`, `npm test`, and `npm run build`**; verify video playback, PDF open/download, and offline actions remain separate.

### Task 2: Dersler responsive parity

**Files:**
- Modify: `src/style.css`
- Modify: `src/dersler.js`
- Test: `test/dersler-saved-items.test.js`

**Interfaces:**
- Consumes: shared save state and current category/search controls.
- Produces: search, category chips, saved actions, and result cards that fit a 390px viewport without horizontal overflow.

- [ ] **Step 1: Verify combined search + category filtering, reset/no-result behavior, and record `scrollWidth` versus `clientWidth` at 390x844.**
- [ ] **Step 2: Align the placement and feedback of search, relevant categories, reset, saved state, and results with Kitab using existing tokens; update responsive rules only** and keep collection links and video/PDF actions rather than adding an irrelevant sort control.
- [ ] **Step 3: Capture and inspect 1280x900 and 390x844 screenshots**, confirm `scrollWidth <= clientWidth`, and repeat the filter checks.
- [ ] **Step 4: Run `node --test test/dersler-saved-items.test.js`, `npm test`, and `npm run build`; test CPU 4x and slow network when the browser supports throttling, otherwise record the limitation.**

## Execution order

Start after the saved-item foundation plan. Complete Task 1 before Task 2. Do not modify the offline stores or video-progress schema unless a focused failing test proves the integration requires it.
