# Maktabah Belajar Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expose Belajar's six catalog books to the shared saved-item experience through a safe additive bridge while preserving its existing study, exam, read, theme, and session behavior.

**Architecture:** Keep the compiled Belajar bundle/styles byte-identical. Use the existing Maktabah bridge to preserve search handoff and add catalog-level saves only where a stable, accessible DOM seam is verified; do not reimplement Belajar internals.

**Tech Stack:** Existing static HTML, vanilla JavaScript bridge, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-18-maktabah-catalog-standardization-design.md`

## Global Constraints

- Do not edit `public/mutaalaa-assets/dersiam.js` or `dersiam.css`; retain their existing hash test.
- Use `belajar-book` records with IDs grounded in the existing six-book data.
- Keep Belajar's theme and session/progress storage independent from the shared catalog count.
- Do not invent book data, questions, answers, or progress percentages.
- Do not add dependencies or deploy.

## Review Focus

- Bundle or stylesheet changes must fail the existing integrity check; test the current SHA-256 assertions.
- Missing or changed DOM selectors must stop the bridge from injecting controls; test an absent-card fixture.
- Reinitializing the bridge must not duplicate save controls; test idempotent initialization.
- Shared-storage failure must be visible and must not interrupt study modes; test a throwing storage adapter.
- Mobile overflow and long Arabic/Turkish titles must be checked at 390x844 without changing the app bundle.

---

### Task 1: Additive saved-item bridge

**Files:**
- Modify: `public/mutaalaa-assets/maktabah-link.js`
- Create: `public/mutaalaa-assets/maktabah-link.css`
- Inspect: `public/mutaalaa.html`
- Test: `test/mutaalaa-page.test.js`
- Test: `test/mutaalaa-saved-items.test.js`

**Interfaces:**
- Consumes: `setSavedItem`/`isSavedItem` behavior from the shared saved-item store; `belajar-book` IDs from existing book data.
- Produces: one accessible save/unsave control per catalog book; existing search handoff/navigation is retained; no change to the compiled runtime.

- [ ] **Step 1: Add failing bridge tests** `mutaalaa_injects_one_save_control_per_known_book`, `mutaalaa_bridge_initialization_is_idempotent`, `mutaalaa_missing_selector_does_not_mutate_bundle_dom`, and `mutaalaa_search_handoff_preserves_query`.
- [ ] **Step 2: Run `node --test test/mutaalaa-page.test.js test/mutaalaa-saved-items.test.js`** and confirm the bridge behavior is missing.
- [ ] **Step 3: Verify the actual DOM seam**; load the bridge and its additive stylesheet from `public/mutaalaa.html` only if they are not already loaded, then add controls only through the bridge. If no stable accessible seam exists, stop and report the gap rather than editing the compiled bundle.
- [ ] **Step 4: Run the focused tests** and verify bundle/style hashes remain unchanged and existing study/exam/read controls still work.

### Task 2: Belajar responsive check

**Files:**
- Modify: `public/mutaalaa-assets/maktabah-link.css`
- Test: `test/mutaalaa-saved-items.test.js`

**Interfaces:**
- Consumes: bridge-owned save controls from Task 1.
- Produces: no new horizontal overflow caused by Maktabah bridge controls.

- [ ] **Step 1: Capture the 1280x900 and 390x844 baseline after save controls are added; record `scrollWidth` versus `clientWidth` at 390x844.**
- [ ] **Step 2: Adjust only bridge-owned or outer-page layout** in the additive stylesheet to prevent overflow; do not change compiled assets or the internal theme.
- [ ] **Step 3: Re-run Mutaalaa tests, confirm `scrollWidth <= clientWidth`, run `npm test` and `npm run build`, and test CPU 4x/slow network when supported.**

## Execution order

Start after the saved-item foundation plan. Do not synchronize Belajar's theme or private study/session progress with Maktabah.
