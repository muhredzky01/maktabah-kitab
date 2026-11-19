# Dersler Layout Shift Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce Dersler' tablet cold-load CLS from the measured 0.387 to at most 0.10 without changing its final layout or collection behavior.

**Architecture:** Reserve the measured collection-region height only in the tablet layout band before client-rendered course collections are added. Keep the existing render timing, content, and responsive layout outside that band unchanged.

**Tech Stack:** Existing CSS, existing Node.js built-in test runner, Vite, Chrome DevTools Protocol.

**Spec:** `docs/superpowers/specs/2026-11-14-low-end-performance-design.md`

## Global Constraints

- Keep all pages, features, content, and visual design intact; no new dependencies.
- Keep `public/mutaalaa-assets/dersiam.js` and `dersiam.css` byte-identical.
- Do not deploy. Deployment requires separate explicit user approval.
- Preserve search/filter result correctness, order, favorites, reading history, offline media, and responsive RTL behavior.
- Dersler' tablet/Fast 3G CLS must be at or below 0.10, and all collection controls must remain usable.

## Review Focus

- At 820x1180, client-rendered collections must not shift the results bar, media tools, or footer; measure the entire initial-load CLS.
- At widths 721px and 980px, the reservation must still contain the rendered collections without overflow; verify both boundaries.
- At 720px and 981px, the new tablet-only rule must not affect the existing mobile or desktop layouts; compare computed styles and horizontal bounds.
- Arabic RTL must retain collection ordering, readable summaries, and no horizontal overflow; verify the RTL locale at tablet width.
- Expanded course content, favorites, PDF actions, and video playback must still work after the initial render; rerun the existing Dersler tests and interaction smoke checks.

---

### Task 1: Reserving the tablet collection region

**Files:**
- Modify: `src/style.css`
- Test: `test/dersler-page.test.js`

**Interfaces:**
- Consumes: the existing `.lesson-collections` grid and dynamically populated collection elements.
- Produces: a tablet-only `min-height: 300px` reservation for `.lesson-collections` at widths 721px through 980px; no markup or JavaScript API changes.

- [ ] **Step 1: Write the failing stylesheet regression test** in `test/dersler-page.test.js`. Assert that the 721px–980px media query gives `.lesson-collections` a 300px minimum height and does not change the default rule.

- [ ] **Step 2: Run the focused test to confirm it fails.**

Run: `node --test test/dersler-page.test.js`

Expected: only the new tablet reservation test fails.

- [ ] **Step 3: Add the tablet-only reservation** to `src/style.css`. Use `@media (min-width: 721px) and (max-width: 980px)` and set `.lesson-collections { min-height: 300px; }`; leave all existing grid columns, gaps, and styles intact.

- [ ] **Step 4: Run the focused test and the Dersler page tests.**

Run: `node --test test/dersler-page.test.js`

Expected: all Dersler page tests pass.

- [ ] **Step 5: Verify the layout-shift target in Chrome.** On `/dersler.html`, use 820x1180, DPR 2, CPU 4x, Fast 3G, and cleared HTTP/origin storage. Confirm CLS is at most 0.10, the collection region does not shift adjacent content, and all 13 course disclosures and actions remain present.

- [ ] **Step 6: Verify breakpoint and RTL behavior.** Check widths 360, 720, 721, 820, 980, and 981 px; switch to Arabic RTL at tablet size. Confirm there is no horizontal overflow and no visible extra blank reservation outside the tablet band.

- [ ] **Step 7: Run `npm run build`.**

Expected: Vite production build succeeds; no dependency or Belajar bundle changes.

---

## Shared Final Verification

Complete `docs/superpowers/plans/2026-11-14-kitab-search-performance.md` before running the integrated regression gate. Then run `npm test`, `npm run build`, and the same 48-case matrix from the design spec. Compare each catalog's cold/warm LCP, TBT, CLS, load time, lab event timing, memory, console/network issues, and viewport overflow against the recorded baseline. Do not deploy.
