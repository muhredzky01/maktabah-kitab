# Static Quran and Page-Based Tafsir Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the native Quran reader from the supplied Arabic and Indonesian verse files, with independently navigable per-page text from Al-Qurthubi, Ath-Thabari, and Ibnu Katsir.

**Architecture:** A local Node builder validates Quran, translation, Tanzil metadata, and tafsir page inventories, then emits versioned same-origin JSON. The existing vanilla-JS reader lazily loads static data, while a separate tafsir view navigates source, volume, PDF part, and page without associating pages with ayahs.

**Tech Stack:** Existing Node/Vite/vanilla JavaScript and `pdfjs-dist`; build-only `tesseract.js`, `@napi-rs/canvas`, and local Indonesian/Arabic trained-data packages for OCR. No new runtime dependency or remote data/OCR calls.

**Spec:** `docs/superpowers/specs/2026-11-17-quran-catalog-design.md`; product requirements in `PRD-LITE-AL-QURAN.md`. The user's later instructions override the PRD's source and no-OCR restrictions.

## Global Constraints

- The Quran source starts at 1:1 and ends at 114:6; validate exactly 114 surahs and 6,236 ayahs.
- Start the displayed Quran at Surah Al-Fatihah; include no pre-Fatihah content.
- Preserve the supplied Arabic and translation text exactly; do not author, correct, normalize, or complete either text.
- Tafsir is per source PDF page, not per ayah. Never infer or store an ayah-to-tafsir-page mapping.
- Offer Al-Qurthubi, Ath-Thabari, and Ibnu Katsir; Ibnu Katsir is the default.
- Use one-based PDF page numbers and preserve source, logical volume, PDF part, filename, and source hash as provenance.
- Keep PDF files and rendered OCR images out of runtime assets; do not use external APIs, remote OCR, or network access in the builder.
- Run a representative local OCR pilot first. Stop before full OCR if the result is not readable; label OCR as machine-generated and warn on low confidence.
- Do not claim human review or independently verified publication rights. Preserve source attribution and the owner's confirmation.
- Use Tanzil `quran-data.xml` metadata v1.0 as declared `cc-by`; record that the metadata does not specify a CC BY version.
- Keep Quran data out of localStorage; retain the existing guest storage behavior and support Indonesian, Turkish, English, and Arabic UI locales.
- This is a folder-backed workspace without Git metadata; verify each task without creating commits.

## Review Focus

- Arabic/translation key gaps, duplicates, malformed lines, or a mismatch in exact source text must fail data generation; cover in Task 1 parser tests.
- Missing, reordered, or unsupported Tanzil surah/juz metadata must fail rather than be inferred; cover in Task 1 metadata tests.
- Ambiguous PDF volume/part names or an incomplete PDF page inventory must fail rather than silently omit pages; cover in Task 3 tests.
- OCR output that is low-confidence or blank must be visibly warned or marked unavailable; cover in Tasks 2–3.
- Missing/malformed static JSON and untrusted text must produce a recoverable error and safe text rendering, never an API fallback or HTML injection; cover in Tasks 4–5.

---

### Task 1: Quran, Translation, and Metadata Inputs

**Files:**
- Create: `scripts/quran/sources/quran-uthmani.txt`
- Create: `scripts/quran/sources/id.indonesian.txt`
- Create: `scripts/quran/sources/quran-data.xml`
- Create: `scripts/quran/translationData.js`
- Create: `scripts/quran/metadataData.js`
- Create: `src/quran/search.js`
- Modify: `scripts/quran/sourceData.js`
- Modify: `test/quran-data-builder.test.js`
- Create: `test/quran-search.test.js`
- Modify: `docs/quran-sources.md`
- Modify: `docs/quran-phase-1a-report.md`
- Modify: `docs/quran-phase-2-5-report.md`

**Interfaces:**
- `parseTranslationText(sourceText) -> { surahs, sourceSha256, recordSha256 }`; records are `{ id, verses: [{ n, tr }] }`.
- `validateQuranSources(arabic, translation) -> { surahCount, verseCount, countsBySurah }`; Arabic and translation keys must match exactly.
- `parseTanzilMetadata(xmlText) -> { chapters, juzs, sourceSha256 }`; chapter fields map `name`/`tname`/`ename` to `name_arabic`/`name_latin`/`name_english`, plus `verses_count`, `revelation_place`, and `revelation_order`; do not invent an Indonesian surah meaning. Juz entries retain their exact starting surah/ayah.
- `normalizeQuranSearchText(text, language) -> string`; Arabic search removes harakat and tatweel without changing source text; Indonesian search lowercases, strips combining marks, and collapses whitespace.
- `buildQuranSearchIndexes(surahs) -> { ar, id }`; each entry is `{ key, surah, ayah, text }` using normalized search-only text.
- `searchQuranIndex(index, query, limit = 50) -> SearchResult[]`; return substring matches against normalized query text.

- [ ] Copy the supplied Arabic and translation files byte-for-byte into `scripts/quran/sources/`; obtain the official Tanzil metadata XML from `https://tanzil.net/res/text/metadata/quran-data.xml` and preserve it unchanged.
- [ ] Add failing tests named `parsesTranslationWithoutChangingVerseText`, `rejectsTranslationKeyMismatch`, `startsAtAlFatihahWithoutPreface`, and `parsesTanzilChapterAndJuzMetadata`. Assert 6,236 matching records, 114 chapters, 30 juz, and the 1:1, 2:142, 2:253, and 78:1 anchors against the supplied inputs.
- [ ] Run `node --test test/quran-data-builder.test.js` and confirm the new tests fail for missing parsers or invalid fixtures.
- [ ] Implement the parsers and validation. Ignore only documented translation metadata/comment lines; reject empty, duplicate, malformed, missing, or out-of-order verse records. Map `type` to the existing `makkah`/`madinah` values and derive `bismillah_pre` as false only for surahs 1 and 9.
- [ ] Run `node --test test/quran-data-builder.test.js`; all parser tests and existing Arabic integrity tests pass.
- [ ] Add failing search tests named `normalizesSearchTextWithoutChangingSourceText` and `searchesArabicAndIndonesianIndexes`; run `node --test test/quran-search.test.js`, implement the pure helpers, and rerun until they pass.
- [ ] Record all three input hashes, Tanzil attribution/license declaration, and the owner-confirmed translation rights status in `docs/quran-sources.md`.

### Task 2: Local OCR and Representative Pilot

**Files:**
- Create: `scripts/quran/localOcr.js`
- Create: `scripts/quran/tafsirPages.js`
- Create: `scripts/ocr-quran-pilot.mjs`
- Create: `test/quran-tafsir-pages.test.js`
- Create: `docs/quran-ocr-pilot.md`
- Modify: `package.json`

**Interfaces:**
- `ocrPdfPage({ page, language, recognize }) -> { text, confidence, method: "ocr", quality }`; `recognize` is injectable for tests.
- `selectPilotPages(inventory) -> PdfPageRef[]`; select one middle page from each Ibnu Katsir PDF part and first/middle/last pages from each Qurthubi/Thabari no-text set.
- `enumerateTafsirPdfs({ qurtubiRoot, tabariRoot, ibnKathirRoot }) -> PdfPart[]`; every part has explicit `sourceId`, `volume`, `part`, and `filePath`.

- [ ] Add failing tests named `selectsRepresentativePagesFromEverySource` and `marksBlankOrLowConfidenceOcr`.
- [ ] Run `node --test test/quran-tafsir-pages.test.js` and confirm the new cases fail.
- [ ] Add the four OCR packages as development dependencies: `@napi-rs/canvas`, `tesseract.js`, and the local `@tesseract.js-data/ind` / `@tesseract.js-data/ara` models. Configure PDF.js rendering and Tesseract model paths locally; do not allow CDN fallback.
- [ ] Implement source inventory parsing. If a volume or part cannot be read from folder/file naming, stop with the offending path instead of guessing.
- [ ] Implement the OCR adapter and pilot command. Render only the selected pages, collect Tesseract confidence and source provenance, and write a compact report with engine/model versions, languages, settings, sample coverage, errors, and representative page images in a temporary local directory.
- [ ] Run `node --test test/quran-tafsir-pages.test.js` and confirm the injected OCR cases pass.
- [ ] Run `node scripts/ocr-quran-pilot.mjs --qurtubi-root "C:\Users\riski\Downloads\Tafsir Al Qurthubi" --tabari-root "C:\Users\riski\Downloads\Tafsir Ath Thabari" --ibn-kathir-root "C:\Users\riski\Downloads\Tafsir Ibnu Katsir" --languages ind,ara,ind+ara --report docs/quran-ocr-pilot.md`. Compare representative OCR output with the local page images and record the selected language and low-confidence threshold in the report.
- [ ] If the pilot is not readable enough for the intended reader, stop here and report the evidence; do not process the full scanned corpus.

### Task 3: Complete Static Dataset Generation

**Files:**
- Modify: `scripts/quran/tafsirPages.js`
- Modify: `scripts/build-quran-data.mjs`
- Modify: `package.json`
- Modify: `test/quran-tafsir-pages.test.js`
- Modify: `test/quran-data-builder.test.js`
- Generate: `public/data/quran/v1/manifest.json`
- Generate: `public/data/quran/v1/chapters.json`
- Generate: `public/data/quran/v1/juzs.json`
- Generate: `public/data/quran/v1/surah/{1..114}.json`
- Generate: `public/data/quran/v1/search/{ar,id}.json`
- Generate: `public/data/quran/v1/tafsir/{source}/catalog.json`
- Generate: `public/data/quran/v1/tafsir/{source}/v{volume}/part{part}.json`

**Interfaces:**
- `buildTafsirPart(pdfPart, { extractTextPage, ocrPage }) -> { sourceId, volume, part, pages }`; each page carries `pdfPage`, `text`, `method: "pdf-text" | "ocr" | "unavailable"`, optional `confidence`, and `quality`, with no ayah key.
- `buildQuranDataset({ arabic, translation, metadata, tafsir, builtAt }) -> { manifest, files }`; `files` maps relative output paths to serialized JSON.
- Runtime schema: each surah file is `{ id, verses: [{ n, ar, tr, fn: [] }] }`; each tafsir part file is `{ sourceId, volume, part, pages: [{ pdfPage, text, method, confidence?, quality }] }`.
- Catalog schema: chapter records retain `name_arabic`, `name_latin`, `name_english`, `verses_count`, `revelation_place`, `revelation_order`, and `bismillah_pre`; juz records retain `{ juz_number, verse_mapping }`, with ranges calculated from the exact chapter counts and Tanzil start points.

- [ ] Add failing tests named `preservesEveryPageAndItsProvenance` and `rejectsIncompleteOrAmbiguousTafsirInventory`. Assert that an OCR-empty page is explicit `unavailable`, source page numbers are one-based, and no page record contains an ayah reference.
- [ ] Run the focused builder tests and confirm they fail before implementation.
- [ ] Generate Quran/translation files per surah, Tanzil chapter/juz metadata, normalized lazy search indexes, and per-PDF-part tafsir files. Extract selectable PDF text; OCR only missing/unusable pages in Qurthubi/Thabari and all Ibnu Katsir pages after the pilot gate.
- [ ] Generate each `tafsir/{source}/catalog.json` as `{ sourceId, volumes: [{ volume, parts: [{ part, pageCount, file }] }] }`; keep source/volume/part provenance explicit and reject duplicate or missing PDF page numbers.
- [ ] Include source hashes, parser/build versions, counts, attribution, rights status, per-method/page quality counts, measured output sizes, and hashes for every generated file in `manifest.json`. Fail on duplicate/missing page keys or a count mismatch.
- [ ] Run the focused tests, then build with:
  `node scripts/build-quran-data.mjs --arabic scripts/quran/sources/quran-uthmani.txt --translation scripts/quran/sources/id.indonesian.txt --metadata scripts/quran/sources/quran-data.xml --qurtubi-root "C:\Users\riski\Downloads\Tafsir Al Qurthubi" --tabari-root "C:\Users\riski\Downloads\Tafsir Ath Thabari" --ibn-kathir-root "C:\Users\riski\Downloads\Tafsir Ibnu Katsir" --output public/data/quran/v1`
- [ ] Verify the completed inventory is 6,236 ayahs, 18,327 Qurthubi pages, 24,884 Thabari pages, and 4,865 Ibnu Katsir pages (48,076 total); every page has readable text or an explicit blank/unavailable status.

### Task 4: Static Data Client, Catalog, and Local Search

**Files:**
- Create: `src/quran/data.js`
- Modify: `src/quran/main.js`
- Modify: `src/quran/reader.js`
- Modify: `src/quran/searchView.js`
- Modify: `src/quran/catalogView.js`
- Modify: `test/quran-reader.test.js`
- Create: `test/quran-static-data.test.js`
- Modify: `test/quran-storage.test.js`
- Modify: `src/i18n.js`

**Interfaces:**
- `createQuranDataClient({ fetchImpl, basePath })` exposes `loadManifest()`, `loadChapters()`, `loadJuzs()`, `loadVersePage(surah, page)`, `loadSearchIndex(language)`, `loadTafsirCatalog(sourceId)`, and `loadTafsirPart(sourceId, volume, part)`.
- `loadChapters()` and `loadJuzs()` return arrays; `loadVersePage()` returns a 20-ayah slice of `{ key, chapterId, ayah, arabic, translations: [{ resourceName, text, footNotes }] }`.

- [ ] Add failing tests named `loadsOnlySameOriginVersionedData`, `rejectsMalformedStaticDataAndCanRetry`, and `doesNotPersistSourceText`; add a search-view test that renders local matches as safe links.
- [ ] Run the focused tests and confirm missing static-client/search behavior fails.
- [ ] Implement the client with same-origin `/data/quran/v1/` paths, request de-duplication, schema checks, and explicit retryable errors. Never fall back to `/api/quran` or another provider.
- [ ] Replace `createQuranApi` usage in `main.js` with the static client and consume its internal verse records directly. Preserve routes, 20-ayah progressive rendering, bookmarks, last-read position, juz/compare views, and existing storage behavior.
- [ ] Build and lazily load the Arabic and Indonesian indexes only on the Quran search view; use `searchQuranIndex(index, query, limit = 50)` for local substring matches and render safe result links without loading the complete Quran on catalog entry. Show Tanzil's English meaning only with an explicit localized “English meaning” label; hide absent Indonesian meanings.
- [ ] Run focused reader, catalog, static-data, search, route, and storage tests.

### Task 5: Independent Tafsir Reader

**Files:**
- Create: `src/quran/tafsirView.js`
- Modify: `src/quran/reader.js`
- Modify: `src/quran/main.js`
- Modify: `src/quran/domain.js`
- Modify: `src/quran/catalogView.js`
- Modify: `src/quran/quran.css`
- Modify: `src/i18n.js`
- Modify: `test/quran-reader.test.js`
- Modify: `test/quran-routes.test.js`
- Modify: `test/quran-static-data.test.js`

**Interfaces:**
- `mountQuranTafsir({ root, data, state, translate, formatNumber, onNavigate })` renders source, volume, part, page controls and the selected page as a standalone `/quran/tafsir` view.
- `state` is `{ sourceId, volume, part, page }`, initialized to `{ sourceId: "ibn-kathir", volume: 1, part: 1, page: 1 }` and kept separate from the selected Quran ayah.

- [ ] Add failing tests named `tafsirRouteDoesNotRequireAnAyah` and `defaultsToIbnKathirAndNavigatesPdfPagesIndependently`; assert route handling, source switching, part/page boundaries, and source/page state unchanged when Quran ayahs change.
- [ ] Add a failing test named `rendersTafsirAsSafeTextWithOcrWarnings`; assert empty/unavailable status, low-confidence label, and no ayah mapping.
- [ ] Run the focused UI tests and confirm the placeholder tafsir behavior fails them.
- [ ] Add `/quran/tafsir` as an independent route and an entry link in the Quran catalog and reader. Change the Study Mode Tafsir tab to link to that view; do not render page text inside the ayah-specific panel.
- [ ] Load only the chosen source/volume/PDF-part chunk. Render page text via text nodes, identify selectable-PDF extraction versus machine OCR, show source/volume/part/PDF-page provenance, and provide a clear low-confidence or unavailable state.
- [ ] Add localized labels and status messages for Indonesian, Turkish, English, and Arabic; preserve keyboard operation, visible focus, `lang`, and `dir`.
- [ ] Run the focused reader and static-data tests, including malformed page text rendered without HTML interpretation.

### Task 6: Retire Quran API and Complete Acceptance Checks

**Files:**
- Delete: `src/quran/api.js`
- Delete: `api/quran/`
- Delete: `server/quran/`
- Delete: `test/quran-api-client.test.js`
- Delete: `test/quran-provider.test.js`
- Delete: `test/quran-handlers.test.js`
- Delete: `test/quran-deployment-routes.test.js`
- Delete: `docs/quran-api-setup.md`
- Modify: `test/quran-static-architecture.test.js`
- Modify: `docs/quran-sources.md`
- Modify: `docs/superpowers/specs/2026-11-17-quran-catalog-design.md`
- Modify: `PRD-LITE-AL-QURAN.md`

- [x] Add a failing architecture assertion that active Quran code, routes, deployment output, and setup docs contain no Quran API/provider path or credential requirement.
- [x] Run `node --test test/quran-static-architecture.test.js` and confirm the legacy paths are detected.
- [x] Remove the Quran Foundation provider/routes and API-only tests after all Quran screens use static data. Keep the `/quran` app-shell routes and existing non-Quran APIs unchanged.
- [x] Replace obsolete API attribution and setup guidance with the actual Quran, translation, Tanzil metadata, and tafsir provenance; mark the user's superseding source/OCR decisions in the PRD.
- [ ] Run `node --test`, then `npm run build`. Verify generated output contains static data but no PDFs, OCR images, Quran serverless functions, or secrets; record the measured dataset and bundle sizes.
- [ ] Manually inspect Al-Fatihah 1:1, Al-Baqarah 2:255, At-Tawbah's basmalah behavior, and representative pages from all three tafsir sources. Do not deploy.
