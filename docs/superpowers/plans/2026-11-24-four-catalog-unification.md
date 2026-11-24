# Four-Catalog Unification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans
> for native implementation.

**Goal:** Deliver one coherent, responsive, tested Maktabah Kitab website across
Kitab, Al-Qur'an, Dersler, and Mutaalaa.

**Architecture:** Preserve the existing plain-JavaScript/Vite modules and route
structure. Centralize shared visual states and controls in existing shared CSS;
keep catalog-specific behavior in existing module files and add only focused
tests for changed interactions.

**Tech Stack:** HTML, CSS, ES modules, Vite, Node `node:test`, Playwright MCP.

**Spec:** `docs/superpowers/specs/2026-11-24-four-catalog-unification-design.md`

## Global Constraints

- Keep existing functionality, routes, media sources, language, theme, and saved
  state behavior intact.
- Preserve Arabic Quran/tafsir reading and PDF behavior.
- Use 44px minimum touch targets, visible keyboard focus, reduced-motion support,
  and no horizontal page overflow.
- Do not add invented catalog data or decorative interactions without user value.
- Do not deploy or claim success until tests, build, browser routes, and HTTP
  checks pass.
- Never store credentials or push secrets.
- Never force-push or overwrite an existing target repository.

## Review Focus

- Empty or unavailable catalog: test loading, error, and retry states in the
  owned catalog task.
- Narrow mobile viewport: test 320px/390px without horizontal overflow in the
  browser verification task.
- RTL Arabic: verify Quran and Arabic interface direction remain usable in the
  Quran task.
- Deep-linked routes: verify `quran/surah`, `juz`, `tafsir`, and bookmarks routes
  without losing state in the Quran task.
- Offline and saved-state data: verify saved-item controls do not alter storage
  shape in the catalog-specific tasks.

---

### Task 1: Establish the baseline

**Files:**
- No source edits.
- Test: `test/*.test.js`

- [ ] **Step 1: Run the complete test suite**

Run: `npm test`

Expected: 366 tests pass; any failures are documented before changes.

- [ ] **Step 2: Run the production build**

Run: `npm run build`

Expected: build succeeds and writes `dist/`.

- [ ] **Step 3: Run browser smoke checks**

Open `/`, `/quran`, `/dersler.html`, and `/mutaalaa.html`.

Expected: each route loads with no new browser console errors.

### Task 2: Add shared catalog UI primitives

**Files:**
- Modify: `src/style.css`
- Modify: `src/quran/quran.css`
- Test: `test/quran-catalog-view.test.js`

- [ ] **Step 1: Add failing assertions for shared control sizing and pressed states**

In existing `test/quran-catalog-view.test.js`, assert that Quran catalog controls
use 44px minimum height and that active tabs expose `aria-pressed="true"`.

- [ ] **Step 2: Run the focused test and observe failure**

Run: `npm test -- test/quran-catalog-view.test.js`

Expected: FAIL on the new shared-control assertion.

- [ ] **Step 3: Define shared semantic CSS variables in `src/style.css`**

Add variables for control height, control padding, control radius, surface,
divider, focus, active, and hover states. Do not duplicate page-specific colors.

- [ ] **Step 4: Apply shared control patterns to Quran in `src/quran/quran.css`**

Use existing classes and variables; preserve Arabic typography and route behavior.

- [ ] **Step 5: Run the focused test**

Run: `npm test -- test/quran-catalog-view.test.js`

Expected: PASS.

### Task 3: Polish Quran catalog and routes

**Files:**
- Modify: `src/quran/catalogView.js`
- Modify: `src/quran/main.js`
- Modify: `src/quran/quran.css`
- Test: `test/quran-catalog-view.test.js`
- Test: `test/quran-routes.test.js`
- Test: `test/quran-phase2-5.test.js`

- [ ] **Step 1: Add route assertions for catalog, surah, juz, tafsir, bookmarks, and
  compare deep links**

Assert that each route uses an actual `/quran...` link and returns its existing
view state.

- [ ] **Step 2: Run route tests and verify baseline**

Run: `npm test -- test/quran-routes.test.js test/quran-phase2-5.test.js`

Expected: pass; record unrelated failures.

- [ ] **Step 3: Normalize Quran catalog header actions and control spacing**

Preserve labels and existing event handlers. Keep search, tabs, places, sort,
save, tafsir, mushaf, and bookmark controls usable at 320px.

- [ ] **Step 4: Verify no new route or state regression**

Run: `npm test -- test/quran-catalog-view.test.js test/quran-routes.test.js test/quran-phase2-5.test.js`

Expected: PASS.

### Task 4: Align Kitab catalog shell

**Files:**
- Modify: `src/main.js`
- Modify: `src/style.css`
- Test: `test/catalog.test.js`
- Test: `test/catalog-page.test.js`
- Test: `test/catalog-route-state.test.js`

- [ ] **Step 1: Add assertions for a shared header/nav and catalog control labels**

Use existing DOM/public-interface test seams; assert navigation remains a real
link set and primary controls keep 44px touch sizing.

- [ ] **Step 2: Implement the narrowest CSS/markup adjustments**

Keep all existing search, filters, grid/list toggle, pagination, saved items,
reader, and subject behavior unchanged.

- [ ] **Step 3: Run focused Kitab tests**

Run: `npm test -- test/catalog.test.js test/catalog-page.test.js test/catalog-route-state.test.js`

Expected: PASS.

### Task 5: Align Dersler and Mutaalaa shells

**Files:**
- Modify: `src/dersler.js`
- Modify: `src/style.css`
- Modify: `public/mutaalaa.html`
- Test: `test/dersler-page.test.js`
- Test: `test/mutaalaa-page.test.js`
- Test: `test/mutaalaa-navigation.test.js`

- [ ] **Step 1: Add viewport/responsive assertions through existing page tests**

Assert primary navigation and toolbar controls remain accessible and no route
links are replaced by decorative elements.

- [ ] **Step 2: Apply shared shell and control sizing**

Preserve Dersler course data, Mektubat pagination, saved items, playback, and
Mutaalaa navigation/storage behavior.

- [ ] **Step 3: Run focused Dersler/Mutaalaa tests**

Run: `npm test -- test/dersler-page.test.js test/mutaalaa-page.test.js test/mutaalaa-navigation.test.js`

Expected: PASS.

### Task 6: Browser responsive and console verification

**Files:**
- No source edits unless browser evidence exposes a defect.

- [ ] **Step 1: Open all four catalogs in desktop viewport**

Verify `/`, `/quran`, `/dersler.html`, and `/mutaalaa.html`.

Expected: no console errors and no broken primary navigation.

- [ ] **Step 2: Open all routes at 390px and 320px widths**

Expected: no horizontal page overflow; primary actions are reachable.

- [ ] **Step 3: Exercise primary interactions**

Verify Quran search/open/save, Kitab search/filter/save, Dersler search/filter,
and Mutaalaa navigation.

Expected: interaction state changes and URLs remain valid.

### Task 7: Complete repository, test, build, and deployment gate

**Files:**
- Modify: repository docs only if setup results require them.

- [ ] **Step 1: Run full tests and build**

Run: `npm test && npm run build`

Expected: full suite passes and build succeeds.

- [ ] **Step 2: Inspect Git status and remote**

Run: `git status --short --branch && git remote -v`

Expected: only intended source changes remain; secrets/build outputs are absent.

- [ ] **Step 3: Create or reuse the verified GitHub target**

Verify `https://github.com/muhredzky01/maktabah-kitab` via authenticated GitHub
access. If inaccessible or missing write permission, stop before push and report
the exact authentication/permission blocker.

- [ ] **Step 4: Commit and push without rewriting history**

Create a focused commit and push current `main` to the verified remote.

Expected: commit SHA and `origin/main` verification show the pushed source.

- [ ] **Step 5: Trigger Vercel deployment**

Use the existing Vercel project/repository linkage or `npm run site:deploy`.

Expected: deployment returns a public HTTPS URL.

- [ ] **Step 6: Verify public primary routes**

Check `/`, `/quran`, `/dersler.html`, and `/mutaalaa.html` for HTTP 200.

Expected: all primary routes resolve successfully or a specific blocker is
reported.
