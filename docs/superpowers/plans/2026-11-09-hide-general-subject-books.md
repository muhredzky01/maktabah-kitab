# Hide General-Subject Books Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to implement this plan task-by-task.

**Goal:** Remove exactly the 806 books in the 54 approved general-subject categories from the web catalog while leaving Drive files and the website's visual design unchanged.

**Architecture:** Keep one case-insensitive category exclusion policy in a small shared module. Apply it both when syncing Drive and to the checked-in catalog, with regression tests guarding the 54-category/806-book boundary and Islamic/Arabic categories that must remain.

**Tech Stack:** Existing Node.js ES modules, JSON catalog, Node test runner, Vite, Vercel CLI.

**Spec:** `docs/superpowers/specs/2026-11-09-hide-general-subject-books-design.md`

## Global Constraints

- Hide only the 54 exact leaf categories and 806 entries listed in the spec.
- Do not delete, move, or alter any Google Drive source file.
- Preserve all other categories and keep the existing interface/design unchanged.
- Apply exclusions during future catalog synchronization so hidden books do not reappear.
- PDF contents are not verified; classification is based on the existing category analysis.

## Review Focus

- Category case differences must not allow a hidden category back into the catalog; pin with mixed-case predicate tests in Task 1.
- Similar but non-excluded Islamic/Arabic categories must remain; pin Ekonomi Syari'ah, Psikologi Islam, Bahasa Arab, and Sejarah Islam in Task 1.
- A future sync must apply exactly the same policy as the checked-in catalog; pin the shared filter's retained/excluded sample behavior in Task 1 and use it in Task 2.
- The final checked-in catalog must contain exactly 3,141 books, all outside the exclusion set; pin this in Task 2.
- Source Drive data must remain untouched; limit implementation to local catalog/sync/docs. Deploy only after validation in Task 3.

---

### Task 1: Define and test catalog category exclusions

**Files:**
- Create: `src/catalogExclusions.js`
- Create: `test/catalog-exclusions.test.js`
- Reference: `docs/superpowers/specs/2026-11-09-hide-general-subject-books-design.md`

**Interfaces:**
- Produce `excludedCatalogCategories`, a `Set` of the exact 54 category names from the spec.
- Produce `isExcludedCatalogCategory(category)`, a case-insensitive exact-match predicate.
- Produce `filterCatalogBooks(books)`, returning a new array without excluded categories.

- [x] **Step 1: Write failing tests** in `test/catalog-exclusions.test.js` for the exact 54-category set, 806 sum of the spec's category counts, case-insensitive exact matching, and preserving nearby categories such as `Ekonomi Syari'ah`, `Psikologi Islam`, `Bahasa Arab`, and `Sejarah Islam`.
- [x] **Step 2: Run the focused test** with `node --test test/catalog-exclusions.test.js`; confirmed it failed because the module was not present.
- [x] **Step 3: Implement the shared policy** in `src/catalogExclusions.js` using the exact category names from the spec and no substring matching.
- [x] **Step 4: Add filter behavior tests** with a small mixed-category book array; confirmed only exact excluded categories are removed and the input array is not mutated.
- [x] **Step 5: Run the focused test** with `node --test test/catalog-exclusions.test.js`; all assertions passed.

### Task 2: Apply the policy to sync and the published index

**Files:**
- Modify: `scripts/sync-drive-catalog.js`
- Modify: `src/books.json`
- Modify: `PRODUCT.md`
- Modify: `README.md`
- Test: `test/catalog.test.js`

**Interfaces:**
- Consume `filterCatalogBooks(books)` from `src/catalogExclusions.js`.

- [x] **Step 1: Add regression assertions** in `test/catalog.test.js` that the checked-in catalog contains 3,141 books, has no excluded category, and retains representative Islamic/Arabic categories.
- [x] **Step 2: Run the focused catalog tests** with `node --test test/catalog.test.js`; confirmed the new count assertion failed before filtering.
- [x] **Step 3: Filter synchronized results** with `filterCatalogBooks` in `scripts/sync-drive-catalog.js` before sorting and writing `src/books.json`.
- [x] **Step 4: Filter the current index** with the same shared predicate; verified 806 entries were removed and 3,141 remain.
- [x] **Step 5: Update product and README truth** to describe 3,141 visible indexed books, the 806-category exclusion, and unchanged Drive sources.
- [x] **Step 6: Run catalog tests** with `node --test test/catalog-exclusions.test.js test/catalog.test.js`; all tests passed.

### Task 3: Validate and deploy

**Files:**
- Verify: `src/books.json`, production catalog assets, `https://maktabah-kitab.vercel.app/`

- [x] **Step 1: Run the full suite** with `npm test`; 104 tests passed, 0 failed.
- [x] **Step 2: Build production assets** with `npm run build`; Vite exited successfully.
- [x] **Step 3: Deploy** with `npm run site:deploy`; Vercel reported the production deployment ready.
- [x] **Step 4: Verify production** returns HTTP 200 and serves the updated 3,141-book catalog while the existing catalog page and controls remain available; the public catalog bundle's SHA-256 matches the tested local build.
