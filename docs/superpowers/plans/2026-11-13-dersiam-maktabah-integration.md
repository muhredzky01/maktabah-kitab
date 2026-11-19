# Dersiam Study Portal Integration Implementation Plan

> **For agentic workers:** Implement this plan task by task. Keep the published Dersiam runtime isolated from Maktabah's existing pages.

**Goal:** Add the authorized Dersiam study portal at `/mutaalaa.html` with its original study data, behavior, and visual design intact, while preserving Maktabah's catalog, Dersler, and reader.

**Architecture:** Serve a local copy of Dersiam's published HTML shell and its unchanged JS/CSS bundles from Maktabah's static `public` directory. Add a small, isolated bridge for return navigation, link to the new route from Maktabah's two existing navigation bars, and precache the page and its same-origin assets through the current service worker.

**Tech Stack:** Existing Vite static site, vanilla JavaScript, Node test runner, service worker.

**Spec:** `docs\superpowers\specs\2026-11-13-dersiam-maktabah-integration-design.md`

## Global Constraints

- Keep Maktabah's catalog, Dersler, reader, data, and existing interactions unchanged.
- Preserve the imported Dersiam JavaScript bundle and stylesheet byte-for-byte; only the HTML asset paths and a separate return-navigation bridge may be added.
- Keep the new app at `/mutaalaa.html`; do not overwrite `index.html` or `dersler.html`.
- Preserve the original Google Fonts references and third-party license notices.
- Add the Mutaalaa navigation label in all four Maktabah locales: `id`, `tr`, `en`, and `ar`.
- Cache the new HTML and local app assets through the existing offline shell mechanism.
- Do not migrate study progress across origins.

## Review Focus

- **A copied bundle changes accidentally:** test its SHA-256 against the authorized downloaded snapshot in Task 1.
- **The production route or assets resolve incorrectly:** test local shell references and build output in Task 1.
- **A supported interface locale lacks its new link label:** test all four translation entries in Task 2.
- **The external portal cannot start offline after shell installation:** test precaching of the HTML, CSS, and JS in Task 3 and verify in the browser in Task 4.
- **The source page's missing favicon causes a 404 on the local site:** test that the shell uses the existing local `/icon.svg` in Task 1.

---

### Task 1: Copy the published Dersiam runtime into an isolated route

**Files:**
- Create: `public\mutaalaa.html`
- Create: `public\mutaalaa-assets\dersiam.js`
- Create: `public\mutaalaa-assets\dersiam.css`
- Create: `public\mutaalaa-assets\maktabah-link.js`
- Test: `test\mutaalaa-page.test.js`

**Interfaces:**
- Consumes: Authorized source snapshot at `https://dersiam.netlify.app/` and its published `/assets/index-DnH7z_Xq.js` and `/assets/index-HnhhOYrV.css`.
- Produces: Static route `/mutaalaa.html`, local Dersiam assets, and an isolated return-link bridge targeting `/index.html`.

- [ ] **Step 1: Write the failing route and integrity tests**

Create `test\mutaalaa-page.test.js` with tests named:

1. `Mutaalaa shell points to local app assets and retains the Dersiam mount point` — assert the title and `#app` root remain, the script and stylesheet point under `/mutaalaa-assets/`, not to the original host, and the favicon points to the existing `/icon.svg`.
2. `Dersiam app bundle and stylesheet match the authorized source snapshot` — compare SHA-256 values with the captured source hashes: JS `FE1DD5DB2105995EBDFBB99D2285B86F0EE95834FA63574B51518C81887CE284`; CSS `36D963AC16F2BD611F077A0111E6915D9181DA439D4BDDB88F409A056218CD10`.
3. `Mutaalaa return bridge inserts one accessible catalog link when the app header mounts` — execute the bridge against a controlled DOM fixture, trigger a header mount and a repeated observer callback, then assert exactly one link targets `/index.html` and is labeled `Maktabah Kitab`.

- [ ] **Step 2: Run the focused tests and confirm they fail**

Run: `node --test test\mutaalaa-page.test.js`

Expected: FAIL because the local page, copied assets, and bridge do not exist yet.

- [ ] **Step 3: Add the static route and byte-identical assets**

Copy the authorized HTML shell and the two downloaded bundles into the listed paths. In `public\mutaalaa.html`, change only the JS/CSS URLs to `/mutaalaa-assets/dersiam.js` and `/mutaalaa-assets/dersiam.css`, keep the `#app` mount point and title, preserve the Google Fonts declarations, add a favicon link to the existing `/icon.svg`, and add the separate bridge module. The source shell has no explicit favicon link; do not copy the HTML fallback returned by `/favicon.ico`.

- [ ] **Step 4: Add the isolated return-link bridge**

In `public\mutaalaa-assets\maktabah-link.js`, observe `#header-bar .header-tools` and add exactly one accessible `Maktabah Kitab` link to `/index.html`. Reuse the published `.neu-button` treatment, make insertion idempotent across header rerenders, and leave the original app bundle unchanged.

- [ ] **Step 5: Run the focused tests and confirm they pass**

Run: `node --test test\mutaalaa-page.test.js`

Expected: all route, source-integrity, and bridge assertions pass.

---

### Task 2: Add navigation from Maktabah's existing pages

**Files:**
- Modify: `src\main.js`
- Modify: `dersler.html`
- Modify: `src\i18n.js`
- Modify: `test\i18n.test.js`
- Create: `test\mutaalaa-navigation.test.js`

**Interfaces:**
- Consumes: `/mutaalaa.html` from Task 1.
- Produces: Accessible Mutaalaa navigation in the catalog and Dersler headers, localized in all supported interface languages.

- [ ] **Step 1: Write the failing navigation and locale tests**

Add tests named:

1. `catalog and Dersler headers link to Mutaalaa` — assert both existing pages have a real `/mutaalaa.html` anchor using the shared `navigation.mutaalaa` key.
2. `Mutaalaa navigation is translated in all supported locales` — assert the key is non-empty for `id`, `tr`, `en`, and `ar`.

- [ ] **Step 2: Run the focused tests and confirm they fail**

Run: `node --test test\mutaalaa-navigation.test.js test\i18n.test.js`

Expected: FAIL because the navigation key and links are absent.

- [ ] **Step 3: Add the localized navigation links**

Add `navigation.mutaalaa` to all four locale dictionaries: Indonesian `Belajar`, Turkish `Mütalaa`, English `Study`, and Arabic `المطالعة`. Add the link to the existing catalog header template in `src\main.js` and to the matching header in `dersler.html`; retain all current links and controls.

- [ ] **Step 4: Run the focused tests and confirm they pass**

Run: `node --test test\mutaalaa-navigation.test.js test\i18n.test.js`

Expected: both links resolve to the new route and the new key exists in every supported locale.

---

### Task 3: Include the study portal in the offline shell

**Files:**
- Modify: `public\service-worker.js`
- Modify: `test\service-worker-offline.test.js`

**Interfaces:**
- Consumes: `/mutaalaa.html` and `/mutaalaa-assets/` files from Task 1.
- Produces: Install-time precaching for the local study page, its JS bundle, and its stylesheet.

- [ ] **Step 1: Write the failing offline-shell test**

Add `offline shell precaches Mutaalaa and its local runtime assets` to `test\service-worker-offline.test.js`. Have the mocked install fetch return the Mutaalaa shell with its local CSS/JS references; assert that `/mutaalaa.html`, `/mutaalaa-assets/dersiam.js`, and `/mutaalaa-assets/dersiam.css` are fetched and cached.

- [ ] **Step 2: Run the focused service-worker test and confirm it fails**

Run: `node --test test\service-worker-offline.test.js`

Expected: FAIL because the Mutaalaa page is not in the install-time shell paths and its asset prefix is not discovered.

- [ ] **Step 3: Precache the route and discover its assets**

Add `/mutaalaa.html` to `CORE_PATHS` and extend the asset-reference matcher to discover `/mutaalaa-assets/` links as well as existing `/assets/` links. Keep existing catalog JSON discovery and all current caching behavior.

- [ ] **Step 4: Run the focused service-worker tests and confirm they pass**

Run: `node --test test\service-worker-offline.test.js`

Expected: all existing offline tests and the Mutaalaa precache test pass.

---

### Task 4: Verify both sites together

**Files:**
- Verify: `public\mutaalaa.html`, `public\mutaalaa-assets\*`, `src\main.js`, `dersler.html`, `src\i18n.js`, `public\service-worker.js`

**Interfaces:**
- Consumes: Completed route, navigation, and cache behavior from Tasks 1–3.
- Produces: Verified production build with both experiences reachable and existing Maktabah behavior intact.

- [ ] **Step 1: Run the full test suite**

Run: `npm test`

Expected: all existing and new tests pass.

- [ ] **Step 2: Run the production build**

Run: `npm run build`

Expected: Vite outputs `mutaalaa.html` and the `mutaalaa-assets` directory alongside existing pages and assets.

- [ ] **Step 3: Browser-check the copied study experience**

Open `/mutaalaa.html` and confirm the six book cards, book selection, card study, exam mode, straight reading mode, chapter selection, question search, answer reveal, and saved progress work. Confirm the page uses the local JS/CSS bundle and the return link goes to Maktabah.

- [ ] **Step 4: Browser-check Maktabah routes and preservation**

At 360 CSS pixels and desktop width, verify navigation from catalog and Dersler, the return link, no horizontal overflow, no console errors, and no broken Maktabah catalog search/filters/favorites, Dersler filtering/pagination/video playback, or PDF reader entry.

- [ ] **Step 5: Browser-check offline behavior**

After the updated service worker installs while online, switch offline and reload `/mutaalaa.html`. Confirm all study interactions remain usable; Google-hosted fonts may fall back to local system fonts.
