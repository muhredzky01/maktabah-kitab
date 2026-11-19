# Kitab Search Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce Kitab's low-end search and cold-load blocking while preserving every result, ordering rule, and catalog interaction.

**Architecture:** Keep `filterBooks` synchronous and retain its public API. Cache derived display/search text per book with mutation-aware invalidation, use one reusable Indonesian numeric collator, and coalesce rapid input renders for 120 ms while synchronizing URL state immediately.

**Tech Stack:** Existing vanilla JavaScript, Node.js built-in test runner, Vite, Chrome DevTools Protocol.

**Spec:** `docs/superpowers/specs/2026-11-14-low-end-performance-design.md`

## Global Constraints

- Keep all pages, features, content, and visual design intact; no new dependencies.
- Keep `public/mutaalaa-assets/dersiam.js` and `dersiam.css` byte-identical.
- Do not deploy. Deployment requires separate explicit user approval.
- Preserve search/filter result correctness, order, favorites, reading history, offline media, and responsive RTL behavior.
- Kitab's low-end search interaction and cold-load TBT must improve without a clear cold-load or LCP regression.

## Review Focus

- A title, language, category, or folder path changed after first search must not reuse stale cached search text; test via a book whose metadata changes between `filterBooks` calls.
- Indonesian display-title aliases and folder-path terms must remain searchable; retain and run the existing display-title and path tests.
- Arabic and Turkish titles, including Unicode normalization and case folding, must keep matching behavior; retain the existing locale-independent search tests and add Arabic and Turkish samples.
- Numeric ascending/descending order, favorite filtering, and selected-subject filtering must remain exact; retain the existing sort/favorite/subject tests.
- Rapid input must coalesce rendering without delaying query URL synchronization; assert the 120 ms scheduling and immediate `syncCatalogRoute()` in the page test, then check it in the browser.

---

### Task 1: Optimizing Kitab search and sort

**Files:**
- Modify: `src/catalog.js`
- Modify: `src/main.js`
- Test: `test/catalog.test.js`
- Test: `test/catalog-page.test.js`

**Interfaces:**
- Consumes: `filterBooks(books, options)` and the existing Kitab route-state helpers.
- Produces: the same `filterBooks` result array/API; an internal `getSearchMetadata(book)` returning `{ displayTitle, normalizedSearchText }`; a module-level `Intl.Collator("id", { numeric: true })`; a 120 ms input-render debounce in `main.js`.

- [ ] **Step 1: Write the search metadata and comparator tests** in `test/catalog.test.js`. Call `filterBooks` on one book, change its title/category/path, and assert the next call finds only the new values and no longer finds the stale values. Add Arabic and Turkish title/path cases. Also temporarily wrap `String.prototype.localeCompare`, call `filterBooks` with multiple titles, restore the original in `finally`, and assert that sorting made zero `localeCompare` calls.

- [ ] **Step 2: Run the catalog tests to verify the comparator regression test fails before the optimization.**

Run: `node --test test/catalog.test.js`

Expected: comparator test fails; existing result-correctness and metadata-mutation tests pass.

- [ ] **Step 3: Implement mutation-aware search metadata** in `src/catalog.js`. Cache `{ title, language, category, pathText, displayTitle, normalizedSearchText }` by book object in a `WeakMap`; reuse only while the source fields still match. Use the cached display title for sorting and one module-level numeric Indonesian collator instead of calling `localeCompare` for every comparison. Keep all existing filter predicates and sort direction unchanged.

- [ ] **Step 4: Run the catalog tests.**

Run: `node --test test/catalog.test.js`

Expected: all tests pass, including the zero-`localeCompare` and metadata-mutation assertions.

- [ ] **Step 5: Add a failing page-level search scheduling test** in `test/catalog-page.test.js`. Assert that input changes reset the page and synchronize the route immediately, cancel the previous render timer, and schedule `render()` once after 120 ms.

- [ ] **Step 6: Run the page test to confirm the scheduling assertion fails.**

Run: `node --test test/catalog-page.test.js`

Expected: the new debounce assertion fails against the current immediate-render handler.

- [ ] **Step 7: Implement the 120 ms search debounce** in `src/main.js`. Keep `syncCatalogRoute()` in the input handler; clear the prior timer and schedule rendering. Clear any pending timer when filters are reset so a stale callback cannot repaint after reset.

- [ ] **Step 8: Run the focused tests.**

Run: `node --test test/catalog.test.js test/catalog-page.test.js`

Expected: all selected tests pass, including the metadata invalidation and immediate URL-state assertions.

- [ ] **Step 9: Check Kitab under the worst baseline profile.** On `/`, use 360x740, DPR 3, touch, CPU 6x, Fast 3G, and cleared HTTP/origin storage. Type a query, verify the same result count/order and URL behavior, and compare the search event duration and TBT against the 816 ms interaction and 2.19 s cold median TBT baselines.

- [ ] **Step 10: Run `npm run build`.**

Expected: Vite production build succeeds without adding dependencies or changing Belajar asset hashes.

---

## Shared Final Verification

After both subsystem plans are complete, run `npm test`, `npm run build`, and the same 48-case matrix from the design spec. Replay Kitab search/favorite/history, Dersler search/filter/save/video startup, PDF link, Telegram destination, and Belajar study/navigation interactions. Compare each catalog's cold/warm LCP, TBT, CLS, load time, lab event timing, memory, console/network issues, and viewport overflow against the recorded baseline. Belajar remains unchanged; do not deploy.
