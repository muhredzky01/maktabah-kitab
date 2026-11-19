# Historical Plan — Earlier Katalog Al-Qur'an Lite Design

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **SUPERSEDED — DO NOT EXECUTE.** This plan records the earlier per-ayah tafsir design, which prohibited OCR and depended on explicit verse mappings. The owner has since selected per-page tafsir, independent volume/page navigation, Ibn Kathir as the default, locally generated OCR after a quality pilot, and the Ruang baca tenang visual direction. The revised design at `docs/superpowers/specs/2026-11-17-quran-catalog-design.md` has passed the builder check and is awaiting owner approval. Replace this plan after approval; preserve completed work as history.

**Historical goal:** Deliver the earlier PRD Lite interpretation with per-verse translation and selectable, verse-mapped tafsir.

**Historical architecture:** A local Node generator writes versioned JSON per surah, and a lazily loaded Vite feature reads those static files. This plan's old OCR prohibition and tafsir mapping requirements are superseded.

**Tech Stack:** JavaScript ES modules, Vite, Node built-ins, `node:test`, existing `pdfjs-dist`, browser `fetch` and `localStorage`.

**Spec:** `docs/superpowers/specs/2026-11-17-quran-catalog-design.md`

## Global Constraints

- Runtime uses only static same-origin files; no backend, API, serverless function, OAuth, secret, or database.
- Local OCR is now authorized for tafsir pages without usable text layers, only after a representative quality pilot. Do not use remote OCR, AI generation, correction, or paraphrase.
- Preserve the supplied Arabic source verbatim; source-derived display slices must reconstruct the original string exactly.
- This version is verse-level only; do not imply word-level translation or tafsir.
- Generate one versioned data file per surah and load only the data needed by the current view.
- Add no runtime dependencies; use the existing Vite, vanilla JavaScript, and `pdfjs-dist` stack.
- Keep attribution, edition, source mapping, and owner-provided distribution permission with the generated data.
- Preserve Maktabah catalog, Dersler, PDF reader, locale/theme, and existing user data; do not deploy.
- The folder has no Git metadata: do not initialize Git, claim commits, or discard pre-existing files.

## Review Focus

- Missing, duplicate, reordered, empty, or malformed Arabic records: `test/quran-data-builder.test.js` must reject them in Task 2.
- Basmalah prefix variants, especially source-specific diacritics, must remain byte-for-byte intact and reconstruct exactly: test in Task 2.
- Tafsir pages must retain source/volume/PDF-part/page provenance; do not infer ayah-to-page mappings. OCR pages require machine-generated labels and low-confidence warnings.
- Missing/malformed static JSON and failed requests must produce an explicit retryable state without provider fallback: test in Task 5.
- Blocked or corrupt `localStorage` must not prevent reading and must report the storage failure: retain and extend the Task 7 storage test.

---

### Task 1: Remove audio from the Quran feature

**Files:**
- Delete: `src\quran\audio.js`
- Delete: `test\quran-audio.test.js`
- Create: `test\quran-static-architecture.test.js`
- Modify: `src\quran\main.js`
- Modify: `src\quran\reader.js`
- Modify: `src\quran\quran.css`
- Modify: `src\quran\storage.js`
- Modify: `src\i18n.js`
- Modify: `test\quran-reader.test.js`
- Modify: `test\quran-routes.test.js`
- Modify: `test\quran-storage.test.js`
- Modify: `test\quran-phase2-5.test.js`
- Modify: `test\quran-static-architecture.test.js`

**Interfaces:**
- Keep `mountQuran({ root, pathname, locale, ... })` as the lazy-loaded feature entry point and remove all audio behavior.
- Keep `createQuranStore()` for guest reading state; supported preferences no longer include reciter, speed, repeat, or auto-scroll audio settings.
- Keep the existing Quran data provider temporarily so the reader remains usable while static data is built. Task 5 removes it only after the static loader is ready.

- [x] **Step 1: Add failing tests** named `quranHasNoAudioSurface` and `quranPageRoutesRemainStatic`; assert Quran UI/storage/i18n contain no audio or reciter controls and `/quran` page rewrites remain present.
- [x] **Step 2: Run** `node --test test/quran-static-architecture.test.js`. Expected: FAIL on existing audio imports, controls, and settings.
- [x] **Step 3: Remove** the audio player, reciter controls, auto-scroll/audio-follow controls, speed/repeat preferences, audio-only translation strings, and audio-specific tests. Preserve verse, bookmark, notes, pin, search-history, target, and progress behavior.
- [x] **Step 4: Run** `node --test test/quran-static-architecture.test.js test/quran-reader.test.js test/quran-storage.test.js test/quran-phase2-5.test.js test/quran-routes.test.js`. Expected: PASS with no audio assertions left in active Quran tests.

### Task 2: Parse and validate the supplied Uthmani source

**Files:**
- Create: `scripts\quran\sourceData.js`
- Create: `src\quran\verseText.js`
- Create: `scripts\build-quran-data.mjs`
- Create: `test\quran-data-builder.test.js`
- Modify: `package.json`

**Interfaces:**
- `parseQuranText(sourceText) -> { surahs, sourceSha256 }`, where `surahs` is ordered and each item is `{ id, verses: [{ n, ar }] }`.
- `validateQuranText(dataset) -> { surahCount, verseCount, countsBySurah }`; throw a typed error with actionable diagnostics on any failed invariant.
- `splitSourceBasmalah(verseText, surahId) -> { prefix, body }` in `src/quran/verseText.js`; return exact slices only, require `prefix + body === verseText`, and import no Node-only APIs.
- `node scripts/build-quran-data.mjs --arabic <path> ...` is local-only; it does not fetch network data or write partial output when validation fails.

- [x] **Step 1: Write failing tests** named `parsesSurahAyahTextWithoutChangingArabic`, `rejectsMalformedDuplicateMissingAndOutOfOrderVerses`, `rejectsEmptyOrInvalidArabicText`, and `requires114Surahs6236VersesAndCountAnchors`; assert exact parsed strings, ordered IDs, and the PRD counts.
- [x] **Step 2: Run** `node --test test/quran-data-builder.test.js`. Expected: FAIL because the parser and validator do not exist.
- [x] **Step 3: Implement** `parseQuranText` and `validateQuranText` with Node built-ins only. Require first record 1:1, last record 114:6, exactly 114 ordered surahs, exactly 6,236 verses, and anchors 1:7, 2:286, 36:83, 67:30, 112:4, 114:6.
- [x] **Step 4: Add failing test** `basmalahSlicesReconstructSourceForAllPrefixVariants`; assert Al-Fatihah and At-Tawbah are not split, ordinary prefixes and source diacritic variants preserve exact slices, and concatenation equals the original text.
- [x] **Step 5: Implement** `splitSourceBasmalah` in `src/quran/verseText.js` so it uses only verified exact source slices; return an explicit validation failure for ambiguous prefixes.
- [x] **Step 6: Add** `arabicValidateOnlyDoesNotWriteOutput` for a synthetic CLI input, then run `node scripts/build-quran-data.mjs --arabic <supplied quran-uthmani.txt> --validate-arabic-only`. Expected: the real source reports 114 surahs and 6,236 verses without writing output.

### Task 3: Audit tafsir sources and establish text-layer coverage

**Files:**
- Create: `scripts\quran\pdfText.js`
- Create: `scripts\quran\tafsirMapping.js`
- Create: `scripts\audit-quran-sources.mjs`
- Create: `docs\quran-sources.md`
- Create: `test\quran-tafsir-data.test.js`

**Interfaces:**
- `extractPdfPages(filePath) -> Promise<{ pageNumber, text }[]>` extracts selectable text through the already-installed PDF.js package.
- The source audit reports per-file/page counts and preserves page provenance. Verse-reference parsing remains an audit artifact only; it is not used to associate tafsir with ayahs.
- `audit-quran-sources.mjs` reports file/page counts, selectable-text coverage, source identity, and unresolved mapping/license gaps. It must not publish data.

- [x] **Step 1: Inspect** all supplied Qurthubi, Thabari, and Ibn Kathir PDFs and record the observed volumes, page counts, text-layer coverage, and available licensing/attribution evidence in `docs/quran-sources.md`. Publisher, edition, and documentary permission/attribution details remain unavailable.
- [x] **Step 2: Write failing tests** named `mapsOnlyExplicitVerseReferences`, `preservesSourcePageAndRange`, `rejectsAmbiguousOrUnreferencedText`, and `doesNotDuplicateRepeatedPassages`. Assert that only explicit references produce segments and source text is unchanged.
- [x] **Step 3: Run** `node --test test/quran-tafsir-data.test.js`. Expected: FAIL because the extractor/mapping helpers are absent.
- [x] **Step 4: Implement** sequential PDF.js text extraction and conservative reference auditing. The audit reported all 4,865 Ibn Kathir pages image-only and found no confident explicit ayah mappings for Qurthubi or Thabari.
- [x] **Step 5: Record** that no separate translation source had yet been supplied at the time of this audit. The owner later supplied `id.indonesian.txt`, validated as 6,236 verse records; see `docs/quran-sources.md`.
- [x] **Step 6: Run** the audit against all three supplied corpora. It reports blocking source gaps; no complete Quran dataset was generated.

**Task 3 outcome:** the initial source audit is complete. Its zero explicit verse mappings do not block the new page-based design. Local OCR is authorized but not yet piloted or run. The task details from Task 4 onward below are historical and must not be executed; write a replacement plan after the revised design is approved.

### Task 4: Build static Quran, translation, tafsir, and metadata files

**Files:**
- Modify: `scripts\build-quran-data.mjs`
- Modify: `scripts\quran\sourceData.js`
- Modify: `scripts\quran\tafsirMapping.js`
- Create: `scripts\quran\manifest.js`
- Create: `public\data\quran\v1\manifest.json`
- Create: `public\data\quran\v1\chapters.json` with `chapters` and `juzs` arrays
- Generate: `public\data\quran\v1\surah\{1..114}.json`
- Generate: `public\data\quran\v1\search\ar.json`
- Generate: `public\data\quran\v1\search\translation.json`
- Create: `test\quran-manifest.test.js`
- Modify: `package.json`

**Interfaces:**
- `buildQuranData({ arabicPath, metadataPath, translationPath, tafsirPaths, outputDirectory }) -> Manifest` validates all sources before writing.
- `Chapter` records are `{ id, name_arabic, name_latin, name_id, verses_count, revelation_place?, revelation_order?, bismillah_pre, juz_start? }`; `Juz` records are `{ juz_number, verse_mapping, verses_count }`.
- `chapters.json` is `{ chapters: Chapter[], juzs: Juz[] }`; each surah file is `{ id, verses: [{ n, ar, translation: { text, sourceId, footnotes } }], tafsir: { qurtubi: TafsirSegment[], tabari: TafsirSegment[], ibnKathir: TafsirSegment[] } }`.
- Search indexes contain `{ key: "surah:ayah", surah, ayah, text }` records and are split into Arabic and translation files; they contain no tafsir prose.
- `manifest.json` records version, source/edition/license/attribution metadata, input hashes, per-file SHA-256 hashes, verse/source coverage, and uncompressed byte sizes.
- Chapter/juz metadata must come from a cited, permitted dataset or owner-verified file; absent optional fields stay absent.

- [ ] **Step 1: Write failing tests** named `requiresSourceProvenanceBeforeWriting`, `rejectsTranslationOrCommentaryCoverageGaps`, `rejectsInvalidTafsirRangesAndMetadataCounts`, and `writesNothingWhenAnyValidationFails`; assert complete coverage and no output files after a failed validation.
- [ ] **Step 2: Run** `node --test test/quran-manifest.test.js`. Expected: FAIL because generator and manifest logic are incomplete.
- [ ] **Step 3: Verify** a permissible source for chapter/juz metadata and record its name, version, license, URL, and hash in `docs/quran-sources.md`. Do not populate names, place, revelation order, or juz from memory.
- [ ] **Step 4: Implement** source merging and per-surah output. Store Arabic source strings unchanged; store translation only when explicitly mapped; store commentary segments with source ranges and volume/page provenance.
- [ ] **Step 5: Implement** manifest generation using Node `crypto` SHA-256 and exact output sizes. Validate all source and output counts before writing any public data file.
- [ ] **Step 6: Run** `node --test test/quran-data-builder.test.js test/quran-tafsir-data.test.js test/quran-manifest.test.js` and then the generator against the supplied real sources. Expected: 114 surah files, 6,236 Arabic verses, all 30 juz with PRD start anchors, Basmalah metadata false for surahs 1 and 9 and true for the others, source-backed translation/tafsir coverage, and a manifest with matching hashes. If source coverage is incomplete, stop and report the gap rather than emitting success-shaped partial data.

### Task 5: Add a static data loader and adapt catalog/reader views

**Files:**
- Create: `src\quran\data.js`
- Delete: `api\quran\chapters.js`
- Delete: `api\quran\juzs.js`
- Delete: `api\quran\surah\[chapterId].js`
- Delete: `api\quran\resources\translations.js`
- Delete: `api\quran\resources\recitations.js`
- Delete: `server\quran\provider.js`
- Delete: `server\quran\handlers.js`
- Delete: `src\quran\api.js`
- Delete: `docs\quran-api-setup.md`
- Delete: `test\quran-api-client.test.js`
- Delete: `test\quran-provider.test.js`
- Delete: `test\quran-handlers.test.js`
- Modify: `test\quran-static-architecture.test.js`
- Modify: `test\quran-deployment-routes.test.js`
- Modify: `docs\superpowers\plans\2026-11-17-quran-catalog-phase-1a.md`
- Modify: `src\quran\main.js`
- Modify: `src\quran\catalog.js`
- Modify: `src\quran\catalogView.js`
- Modify: `src\quran\reader.js`
- Modify: `src\quran\verseText.js`
- Modify: `src\quran\juzView.js`
- Modify: `src\quran\bookmarksView.js`
- Modify: `src\quran\searchView.js`
- Modify: `test\quran-data-loader.test.js`
- Modify: `test\quran-catalog.test.js`
- Modify: `test\quran-catalog-view.test.js`
- Modify: `test\quran-reader.test.js`
- Modify: `test\quran-phase2-5.test.js`

**Interfaces:**
- `createQuranDataLoader({ fetchImpl, basePath })` exposes `loadManifest()`, `loadChapters()`, `loadJuzs()`, `loadSurah(id)`, and `loadSearchIndex(kind)`.
- `loadSearchIndex(kind)` accepts only `"ar"` or `"translation"` and loads the corresponding versioned index lazily.
- `loadSurah(id)` accepts only integer IDs 1–114 and validates the returned `{ id, verses, tafsir }` shape; a 404, malformed JSON, or invalid payload throws a typed `QuranDataError`.
- `getTafsirForAyah(surahData, sourceId, ayah) -> TafsirSegment[]` returns only source-mapped passages whose ranges contain the ayah.
- The reader uses `splitSourceBasmalah` from `src/quran/verseText.js`; rendering the header and body together must reproduce the source verse exactly.
- Existing views consume static `Chapter`, `Verse`, and `TafsirSegment` records; they do not call a Quran API or retain provider-specific fields.

- [ ] **Step 1: Write failing tests** named `loadsOnlyRequestedSurah`, `rejectsInvalidSurahIds`, `reportsStatic404AndNetworkErrors`, and `rejectsMalformedJsonAndSchemas`; assert the URL is versioned, no remote-provider URL is requested, and errors can be retried.
- [ ] **Step 2: Run** `node --test test/quran-data-loader.test.js`. Expected: FAIL because the static loader is absent.
- [ ] **Step 3: Implement** `createQuranDataLoader` and `getTafsirForAyah`; do not add fallbacks to remote APIs or fabricate missing fields.
- [ ] **Step 4: Add failing architecture tests** named `quranHasNoApiSurface` and `quranPageRoutesRemainStatic`; assert no Quran API/client/server function files or runtime API paths remain, and page refreshes still route to the shell.
- [ ] **Step 5: Replace** the old API-backed route data path with `createQuranDataLoader`, then remove the Quran API/provider/functions, setup documentation, and their tests. Mark the Phase 1A API plan superseded without erasing its history.
- [ ] **Step 6: Add failing view tests** named `catalogOmitsUnverifiedMetadata`, `readerShowsSourceTranslationAndSelectedTafsir`, and `rangeTafsirAppearsOnlyForCoveredVerse`; assert all three stable source IDs, visible attribution, and an honest unavailable state.
- [ ] **Step 7: Adapt** the existing catalog, reader, juz, bookmark, and search views to the static data shape. Keep their existing layout and local features where they meet the Lite PRD.
- [ ] **Step 8: Run** `node --test test/quran-static-architecture.test.js test/quran-deployment-routes.test.js test/quran-data-loader.test.js test/quran-catalog.test.js test/quran-catalog-view.test.js test/quran-reader.test.js test/quran-phase2-5.test.js`. Expected: PASS with synthetic-only test fixtures and no active Quran API functions.

### Task 6: Complete native routes, per-verse study, and local search

**Files:**
- Modify: `src\main.js`
- Modify: `src\quran\main.js`
- Modify: `src\quran\domain.js`
- Modify: `src\quran\reader.js`
- Modify: `src\quran\searchView.js`
- Modify: `src\quran\footnotes.js`
- Modify: `src\quran\quran.css`
- Modify: `src\i18n.js`
- Modify: `test\quran-routes.test.js`
- Modify: `test\quran-entry-points.test.js`
- Modify: `test\quran-reader.test.js`
- Modify: `test\quran-footnotes.test.js`
- Create: `test\quran-local-search.test.js`

**Interfaces:**
- `mountQuran({ root, pathname, locale, dataLoader, store, translate, formatNumber })` routes catalog, reader, bookmarks, search, compare, juz, redirects, and not-found states.
- `searchQuran({ query, index, kind }) -> SearchResult[]` performs local substring search against a lazily loaded Arabic-normalized or translation index; it does not load all 6,236 verses.
- The reader's tafsir selector uses stable source IDs `qurtubi`, `tabari`, and `ibnKathir`; changing the selector updates only the source passage panel for the current verse.

- [ ] **Step 1: Add failing route/UI tests** for canonical surah and ayah URLs, aliases, `2:255` search submission, previous/next navigation, not-found routes, and existing shell entry points.
- [ ] **Step 2: Add failing study-mode tests** for source selection, exact verse/range associations, Ibn Kathir translation kept separate from tafsir, missing-source states, footnotes, safe text-node rendering, verse/Arabic-only/translation-only/book display modes, and the 20-verse initial render limit.
- [ ] **Step 3: Add failing tests** named `searchesArabicIndexWithoutHarakat`, `searchesIndonesianTranslationIndex`, `loadsIndexOnlyOnSearchRoute`, and `opensVerseReferenceResult`; assert indexes are lazy and results contain only valid verse keys.
- [ ] **Step 4: Implement** native route dispatch and per-verse study panel using the static loader; no word-level buttons or controls are rendered.
- [ ] **Step 5: Implement** lazy local search and preserve existing last-read/bookmark/notes/pin/compare behavior. Store only stable verse keys and preferences in local storage.
- [ ] **Step 6: Add** localized UI copy for Indonesian, Turkish, English, and Arabic; apply `lang`, `dir`, `translate="no"`, safe text rendering, focus states, and 44px touch targets. Add a visible "Sumber" view for Arabic, translation, metadata, and selected tafsir provenance. Reuse the current Arabic font if it renders harakat and waqf correctly; otherwise add only one licensed lightweight WOFF2 and record its license.
- [ ] **Step 7: Run** `node --test test/quran-routes.test.js test/quran-entry-points.test.js test/quran-reader.test.js test/quran-footnotes.test.js test/quran-local-search.test.js`. Expected: PASS.

### Task 7: Finish Lite personalization, offline behavior, and acceptance

**Files:**
- Modify: `src\quran\storage.js`
- Modify: `src\quran\bookmarksView.js`
- Modify: `src\quran\compareView.js`
- Modify: `src\quran\quran.css`
- Modify: `public\service-worker.js`
- Modify: `test\quran-storage.test.js`
- Modify: `test\service-worker-offline.test.js`
- Modify: `test\quran-phase2-5.test.js`

**Interfaces:**
- Guest data remains namespaced under `mk:quran:*`; Quran content is never stored in localStorage.
- The service worker caches only requested versioned `/data/quran/v1/*` static files on same-origin GET, not API/provider responses or all 114 surahs during install.
- Updating the data version uses a new URL namespace and does not invalidate unrelated Maktabah caches.

- [ ] **Step 1: Add failing tests** named `readingContinuesWhenLocalStorageIsBlocked`, `persistsOnlyVerseKeysAndPreferences`, and `supportsLocalBookmarksNotesPinsCollectionsAndCompare`; assert storage errors are reported and Quran/tafsir text is absent from stored values.
- [ ] **Step 2: Run** `node --test test/quran-storage.test.js test/quran-phase2-5.test.js`. Expected: FAIL only for uncovered Lite requirements.
- [ ] **Step 3: Complete** any missing L4 local notes, collections, pins, compare, or search-history behavior by reusing existing store/view modules; add a Saved adapter only if existing book favorites can safely represent typed Quran references without changing their schema. Otherwise keep Quran bookmarks namespaced and separate; do not add account sync.
- [ ] **Step 4: Add failing service-worker tests** proving only versioned same-origin Quran data is cached on demand and no Quran data is precached.
- [ ] **Step 5: Implement** the versioned static-data cache path and increment the service-worker cache version without changing existing shell caching behavior.
- [ ] **Step 6: Run** `node --test test/quran-storage.test.js test/quran-phase2-5.test.js test/service-worker-offline.test.js`. Expected: PASS.

### Task 8: Full verification and release-readiness report

**Files:**
- Modify: `docs\quran-sources.md`
- Modify: `docs\superpowers\plans\2026-11-17-quran-catalog-lite.md`
- Modify: `test\quran-static-architecture.test.js`

- [ ] **Step 1: Run** all focused Quran tests. Expected: PASS.
- [ ] **Step 2: Run** `npm test`. Expected: all existing and new tests PASS.
- [ ] **Step 3: Run** `npm run build`. Expected: Vite build succeeds, `/quran/*` is a lazy chunk, static Quran JSON is emitted, and no Quran API function or secret is present.
- [ ] **Step 4: Measure** generated JSON bytes, reader JS gzip size, and first-surah load size; record actual values in the manifest/report and compare them with the PRD targets of approximately 60 KB gzip for added JS and under 1.5 seconds for first-surah load on slow 4G.
- [ ] **Step 5: Manually verify** 1:1, 2:1, 9:1, 95:1, 97:1, a long surah, each tafsir's volume/page citations, Arabic RTL on desktop/mobile, and 320px overflow/focus/touch behavior.
- [ ] **Step 6: Compare** each final acceptance item in PRD Lite 10.1 to a test or manual result. Mark the plan complete only for verified items; list unresolved source/license/mapping gaps plainly.
- [ ] **Step 7: Do not deploy.** Report that public release remains blocked until exact source permissions/attributions are recorded and all translation/tafsir mappings pass coverage validation.
