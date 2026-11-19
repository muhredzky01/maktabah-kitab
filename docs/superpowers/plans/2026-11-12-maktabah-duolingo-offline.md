# Maktabah Kitab Duolingo-Inspired UI and Offline Reading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved bright, tactile visual redesign across Maktabah Kitab and add explicit, per-item offline saving for supported Cloudflare PDFs without slowing progressive online reading.

**Architecture:** Keep the existing Vite/JavaScript pages, catalog data, handlers, and PDF.js range reader. Add a shared registry for validated catalog and Mektubat Cloudflare PDFs, persist explicitly saved blobs in a dedicated IndexedDB database/store, connect both existing PDF access flows without changing the video store, then restyle the existing page structures through CSS.

**Tech Stack:** Vite, vanilla JavaScript, PDF.js, IndexedDB, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-12-maktabah-duolingo-offline-design.md`

## Global Constraints

- Preserve existing catalog data, source text, titles, counts, filters, sorting, favorites, video playback, contents navigation, zoom, and downloads.
- Use no Duolingo-owned assets and add no framework or dependency.
- Save a kitab only after the reader explicitly requests it; never download the collection automatically or migrate Google Drive files to Cloudflare.
- Keep Cloudflare PDF first-page rendering progressive; do not await a full-file save before opening a book.
- Only advertise offline saving for catalog or Mektubat entries with a verified Cloudflare media URL; Google Drive availability remains unverified.
- Preserve keyboard access, focus visibility, reduced-motion support, Arabic RTL, and Turkish characters.
- Verify responsive layouts at 360, 768, 1024, and 1440 CSS pixels.
- The project folder has no Git repository, so the plan has no commit steps.

## Review Focus

- **Google Drive or unlisted book:** Offline saving must be unavailable and existing online actions remain intact. Test that the source registry excludes a Drive book and an ID absent from its sources.
- **Untrusted/mismatched media URL:** The source registry must exclude a catalog record whose preview URL does not match its media key and configured Cloudflare base. Test URL mismatch and non-HTTPS production URLs.
- **HTTP failure or empty response:** No partial/empty record may be reported as saved. Test non-2xx, empty-body, and storage-write errors.
- **Storage quota exhaustion:** Explain the failure without claiming offline availability. Test a known insufficient quota and ensure no record is written.
- **Progressive reading under slow media:** Online reading must start without waiting for an offline download and first-page rendering must still use PDF.js range requests. Verify in browser with network throttling and a multi-page Cloudflare PDF.

---

### Task 1: Verified Offline PDF Sources and Store

**Files:**
- Create: `src/offlinePdfSources.js`
- Create: `src/offlinePdfStore.js`
- Create: `test/offline-pdf-store.test.js`
- Reference: `src/mediaConfig.js`, `src/kumpulanKitap.json`, `src/mektubatKirkMana.js`, `src/offlineVideoStore.js`

**Interfaces:**
- Consumes: Catalog entries with verified `mediaKey`/preview URLs and Mektubat files accepted by `getMektubatPdfUrl`.
- Produces: `getOfflinePdfSources(catalogBooks, { catalogMediaBaseUrl, mektubatMediaBaseUrl })` returning canonical source records with stable IDs, titles, filenames, and exact URLs; `createOfflinePdfStore({ sources, storage, fetchImpl, estimateStorage })` returning `canSave(sourceId)`, `save(sourceId, { onProgress, signal })`, `get(sourceId)`, `listSaved()`, and `remove(sourceId)`.
- Catalog IDs remain their existing book IDs; Mektubat IDs use the `mektubat:` prefix plus the source key. The default persistence uses its own IndexedDB database and `pdfs` object store, so the existing video database and schema remain unchanged. `save` stores only a validated non-empty PDF `Blob`; saved records include `id`, `blob`, `sizeBytes`, and `savedAt`.

- [x] **Step 1: Write focused failing tests** proving the source registry includes all 308 catalog Cloudflare PDFs and 479 Mektubat PDFs but excludes Drive PDFs, and covering successful save/list/read/remove, progress, URL mismatch, HTTP/empty-body failure, quota exhaustion, and unknown IDs.
- [x] **Step 2: Run `node --test test/offline-pdf-store.test.js`** and confirm the tests fail because the registry/store are not implemented.
- [x] **Step 3: Implement the source registry** using the existing media URL validators; never accept an arbitrary URL or infer an ID.
- [x] **Step 4: Implement the store** with injectable storage/fetch/quota dependencies, exact registry matching, quota checks, progress reporting, and explicit errors for unsuccessful downloads or writes.
- [x] **Step 5: Run `node --test test/offline-pdf-store.test.js`** and confirm all registry and store tests pass.

### Task 2: Connect Offline PDFs to Catalog and Dersler

**Files:**
- Modify: `src/main.js`
- Modify: `src/pdfReader.js`
- Create: `src/pdfDocumentOptions.js`
- Modify: `src/dersler.js`
- Modify: `dersler.html`
- Modify: `src/i18n.js`
- Test: `test/i18n.test.js`, `test/reader-data.test.js`, `test/dersler-page.test.js`

**Interfaces:**
- Consumes: `getOfflinePdfSources(catalogBooks, { catalogMediaBaseUrl, mektubatMediaBaseUrl })` and `createOfflinePdfStore` from Task 1, plus the current `loadPdfReader()` / `shouldUsePdfJsReader()` flow and Mektubat row renderer.
- Produces: Catalog-reader save/remove controls; per-Mektubat-PDF save/remove and offline-open actions; a combined saved-media list in Dersler; localized progress/status labels in all four existing locales; `createPdfReader.open(source)` accepting either the existing remote URL string or a `Uint8Array`; and the testable `getPdfDocumentOptions(source)` helper in `src/pdfDocumentOptions.js`.

- [x] **Step 1: Add localized labels** for PDF save/remove/progress/saved/unavailable/quota/failure and saved-PDF open in all four locales; extend `test/i18n.test.js` so each new key is required in every locale.
- [x] **Step 2: Add catalog reader controls** in `src/main.js`. Keep Drive items on their current online actions and render offline controls only for registered source IDs.
- [x] **Step 3: Create `src/pdfDocumentOptions.js` exporting `getPdfDocumentOptions(source)`**; keep the remote URL's 1 MiB progressive range settings and use PDF.js data input for a saved `Uint8Array`. Import it from `src/pdfReader.js` so tests do not load bundler-only PDF.js worker URLs.
- [x] **Step 4: Add per-file Mektubat offline controls** in `src/dersler.js` and a `<dialog id="mektubat-pdf-dialog">` with an iframe in `dersler.html`; ensure saved files open from a local Blob and save/remove errors and progress are visible.
- [x] **Step 5: Include saved PDFs in the existing Dersler offline-download panel** without eagerly loading every saved Blob into memory; keep the current video actions and list intact.
- [x] **Step 6: Keep reading independent from saving:** look up an already-saved catalog record when opening; use saved bytes when present, otherwise start remote PDF.js immediately. A user-triggered save must never gate opening or first-page rendering.
- [x] **Step 7: Add tests in `test/reader-data.test.js`** that URL input retains 1 MiB progressive range settings while `Uint8Array` input uses PDF.js data input.
- [x] **Step 8: Run `node --test test/offline-pdf-store.test.js test/i18n.test.js test/reader-data.test.js test/dersler-page.test.js`** and confirm the new flows and existing hooks pass.

### Task 3: Apply the Approved Visual Redesign

**Files:**
- Modify: `src/style.css`
- Reference without changing behavior: `src/main.js`, `dersler.html`, `src/dersler.js`

**Interfaces:**
- Consumes: Existing page DOM, CSS class names, IDs, event handlers, and localization attributes.
- Produces: A consistent bright green/blue/yellow visual system with rounded cards and controls, tactile borders, original kitab-themed covers, responsive catalog grid/list, Dersler collections, reader controls, and clear states for the new offline action.

- [x] **Step 1: Restyle shared tokens, header, catalog, search/filter controls, book cards, and pagination** in `src/style.css`, retaining all existing selectors used by JavaScript and tests.
- [x] **Step 2: Restyle Dersler collections, video controls, and offline-download panels** to match the supplied lesson visual direction without inventing lesson content or changing playback/download behavior.
- [x] **Step 3: Restyle the full-screen PDF reader and offline-save states**, including focus, hover, pressed, disabled, progress, and failure appearance.
- [x] **Step 4: Add responsive and RTL rules** for 360, 768, 1024, and 1440 CSS pixel widths; preserve reduced-motion and visible keyboard focus.
- [x] **Step 5: Run `node --test test/catalog.test.js test/dersler-page.test.js`** and confirm current catalog and Dersler hooks/behavior remain intact.

### Task 4: Document Limitations and Verify End to End

**Files:**
- Modify: `PRODUCT.md`
- Verify: existing `test/` suite and Vite production build

- [x] **Step 1: Update product documentation** to state that offline PDF saving is available only for validated Cloudflare-backed catalog and Mektubat entries, while Google Drive PDFs retain their existing online links and are not promised offline.
- [x] **Step 2: Run `npm test`** and confirm the full existing and new test suites pass.
- [x] **Step 3: Run `npm run build`** and confirm the production build succeeds.
- [x] **Step 4a: Verify browser screens, a Cloudflare PDF opening with its first page rendered, a verified contents list, and a byte-range response.**
- [ ] **Step 4b: Verify remaining interactions** including grid/list, favorites, Dersler playback and video offline save, PDF save/remove, vertical scrolling, contents navigation, zoom, and keyboard focus.
- [x] **Step 5a: Verify responsive widths of 360, 768, 1024, and 1440 CSS pixels** and confirm no horizontal page overflow.
- [ ] **Step 5b: Use network throttling on a multi-page Cloudflare PDF** to confirm the first page appears before the full document downloads.

The production build and full test suite pass. Browser checks confirmed the catalog and Dersler screens at 955px, the responsive layout without horizontal overflow at 360, 768, 1024, and 1440px, and RTL layout at 360px. A Cloudflare PDF opened with its first page rendered, and the worker returned `206 Partial Content` for a 1KiB range request against that 126,881,176-byte sample. The initial 4173 preview origin is not in the worker's local allowlist; the same reader check succeeded at 5173. Grid/list, favorites, Dersler playback/offline video, PDF save/remove, vertical scrolling, zoom, keyboard navigation, and throttled-network timing remain unverified. Saving the sample was intentionally not tested because it would download the full PDF.

