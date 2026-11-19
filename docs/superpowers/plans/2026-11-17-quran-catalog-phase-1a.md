# Katalog Al-Qur'an — Fase 1A Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the reading-only Quran catalog and reader in Maktabah Kitab, backed by verified Quran Foundation data when credentials are configured and an honest unavailable state otherwise.

**Architecture:** Keep the existing Maktabah shell and add a lazily loaded Quran module for `/quran/*`. Vercel Functions under `/api/quran/*` own provider authentication, input validation, response mapping, and short-lived caching; the browser stores only stable reading references and preferences.

**Tech Stack:** JavaScript ES modules, Vite, Node's built-in test runner, Vercel Functions, browser APIs already used by the project.

**Spec:** `docs/superpowers/specs/2026-11-17-quran-catalog-design.md`; source requirements: `PRD-TERPADU-AL-QURAN.md`, Fase 1A.

## Global Constraints

- “Teks Arab, terjemahan, tafsir, hadis HANYA dari API/sumber berlisensi.”
- “Cache konten QF ≤ 7 hari di semua lapisan.”
- “Tanpa JSON konten di repo, tanpa SSG/ISR yang membekukan teks ayat.”
- “Data pengguna lokal menyimpan kunci surah:ayat saja, bukan teks ayat.”
- “UI → route server Maktabah → apis.quran.foundation”; secret hanya di environment server.
- “Jangan menebak endpoint, ID terjemahan, atau ID qari: ambil dari dokumentasi/resources API.”
- “Bila kredensial/izin belum ada: siapkan adapter, env, UI, dan test yang sah; tampilkan status disabled; dokumentasikan apa yang harus diaktifkan.”
- Reuse Maktabah's shell, tokens, localization, and theme; do not add another design system or change existing routes/login.
- No new dependency without a documented need; all provider fixtures are synthetic and test-only.
- This folder has no Git metadata. Preserve the verified source backup and do not claim a commit or deploy.

## Review Focus

- Missing credentials or provider approval: the app shows a clear unavailable state, never fabricated Quran data. Test in Tasks 2 and 4.
- Invalid chapter, verse, or page input: reject safely without upstream requests or crashes. Test in Tasks 1 and 2.
- Expired token, one 401 retry, 403, 429, 5xx, timeout, or malformed provider payload: return bounded, safe errors. Test in Task 2.
- Blocked or unavailable `localStorage`: reading remains usable and storage failure is surfaced. Test in Task 1.
- Long surahs and narrow viewports: render incrementally with correct RTL wrapping and no horizontal overflow. Test in Tasks 5 and 6.

---

### Task 1: Quran reference and guest reading state

**Files:**
- Create: `src/quran/domain.js`
- Create: `src/quran/storage.js`
- Test: `test/quran-domain.test.js`
- Test: `test/quran-storage.test.js`

**Interfaces:**
- Produces `parseQuranReference(input) -> { surah, ayah? } | null`, `parseQuranRoute(pathname) -> Route`, `normalizeSurahQuery(input) -> string`, and `findSurahs(chapters, query) -> Chapter[]`.
- Produces `createQuranStore({ getStorage, onStorageError })` with `readLastRead()`, `writeLastRead(position)`, `readSettings()`, and `writeSettings(settings)`. Storage keys are `mk:quran:lastRead` and `mk:quran:settings`; no Quran text is persisted.

- [x] **Step 1: Write failing tests** for `2:255`, a bare surah number, malformed/out-of-range references, catalog/search/canonical/alias/not-found routes, Latin/Arabic diacritic-insensitive query normalization, and matching `Al-Baqarah`, `al baqarah`, and `baqarah`.
- [x] **Step 2: Run** `node --test test/quran-domain.test.js`. Expected: FAIL because the Quran domain module is absent.
- [x] **Step 3: Implement** the four domain functions; query normalization applies only to user input and never mutates returned Quran content. Route parsing validates URL shape; chapter ayah bounds are checked against API metadata by the reader.
- [x] **Step 4: Write failing storage tests** for valid last-read/settings round trips, schema-invalid values, and a storage provider that throws on access/read/write.
- [x] **Step 5: Run** `node --test test/quran-storage.test.js`. Expected: FAIL because the store is absent.
- [x] **Step 6: Implement** the store with safe defaults and `onStorageError` notification; persist only `{ surah, ayah, ts }` and preference values.
- [x] **Step 7: Run** `node --test test/quran-domain.test.js test/quran-storage.test.js`. Expected: PASS.

### Task 2: Quran Foundation server adapter and functions

**Files:**
- Create: `server/quran/provider.js`
- Create: `server/quran/handlers.js`
- Create: `api/quran/chapters.js`
- Create: `api/quran/juzs.js`
- Create: `api/quran/surah/[chapterId].js`
- Create: `api/quran/resources/translations.js`
- Create: `test/quran-provider.test.js`
- Create: `test/quran-handlers.test.js`
- Create: `docs/quran-api-setup.md`

**Interfaces:**
- Produces `createQuranProvider({ env, fetchImpl, now })` with `getChapters()`, `getJuzs()`, `getSurahVerses(chapterId, page)`, and `getTranslations()`.
- Produces Vercel Web Handler `GET(request)` exports for the four internal routes in the PRD; shared server helpers remain outside `api/` so they are not deployed as routes.
- Handler responses contain only the fields needed by the UI. Content responses use a browser TTL of at most 5 minutes and shared TTL/stale windows of at most 24 hours each; token responses are never cached.

- [x] **Step 1: Verify the current official Quran Foundation OAuth, content endpoint paths/parameters, chapter/juz/translation response shapes, and Vercel Functions routing/runtime docs.** Record the exact source URLs and chosen endpoint mappings in `docs/quran-api-setup.md`; do not infer IDs or paths from old PRD examples.
- [x] **Step 2: Write failing adapter tests** for server-only credential use, environment-specific base URLs, token reuse until 60 seconds before expiry, one token reacquisition and one retry after 401, bounded timeout, malformed JSON, and safe handling of 403/429/5xx.
- [x] **Step 3: Run** the provider and handler test files together before implementation. Expected: FAIL because both server modules are absent.
- [x] **Step 4: Implement** the provider adapter using the verified official paths and injected `fetchImpl`; never log credentials, tokens, or Quran text.
- [x] **Step 5: Write failing handler tests** for accepted chapter/page values, rejected invalid values without upstream calls, minimal response mapping, safe error responses, and cache headers.
- [x] **Step 6: Run** the provider and handler test files together before implementation. Expected: FAIL because both server modules are absent.
- [x] **Step 7: Implement** the four Vercel handlers; missing environment variables return a clear service-unavailable status without exposing configuration details.
- [x] **Step 8: Document** the required server-only environment variable names, pre-live/production setup, required scopes, and owner actions. Keep secret values out of the repository.
- [x] **Step 9: Run** `node --test test/quran-provider.test.js test/quran-handlers.test.js`. Expected: PASS.

### Task 3: Browser API client and direct-route deployment

**Files:**
- Create: `src/quran/api.js`
- Create or modify: `vercel.json`
- Test: `test/quran-api-client.test.js`
- Test: `test/quran-deployment-routes.test.js`

**Interfaces:**
- Consumes the Vercel Functions from Task 2.
- Produces `createQuranApi({ fetchImpl })` with `chapters()`, `juzs()`, `verses(surah, page)`, and `translations()`.
- Produces direct-refresh handling for `/quran/*`; `/api/quran/*` remains routed to server functions.

- [x] **Step 1: Write failing API-client tests** for correct internal paths/query parameters, non-2xx errors, malformed JSON, and bounded request timeouts.
- [x] **Step 2: Run** `node --test test/quran-api-client.test.js`. Expected: FAIL because the client module is absent.
- [x] **Step 3: Implement** the thin same-origin client over the server routes from Task 2.
- [x] **Step 4: Verify** official Vercel routing documentation for static direct-route rewrites and function precedence; record the source URL in `docs/quran-api-setup.md`.
- [x] **Step 5: Add** the minimal rewrite for `/quran` and `/quran/*`, preserving Vercel Function routing for `/api/quran/*`.
- [x] **Step 6: Add a deployment-route test** proving Quran page URLs reach the shell and Quran API URLs are not rewritten to HTML.
- [x] **Step 7: Run** `node --test test/quran-api-client.test.js test/quran-deployment-routes.test.js`. Expected: PASS.

The client and server request timeouts also cover stalled JSON response bodies, with regression tests for both paths.

### Task 4: Quran catalog and metadata navigation

**Files:**
- Create: `src/quran/catalog.js`
- Create: `src/quran/catalogView.js`
- Modify: `src/i18n.js`
- Modify: `src/quran/quran.css`
- Test: `test/quran-catalog.test.js`

**Interfaces:**
- Consumes `createQuranApi()` from Task 3 and the domain/storage modules from Task 1.
- Produces a metadata-only catalog: surah and juz names, counts, revelation order/place, and ranges are rendered only from provider responses; missing optional fields remain absent.

- [x] **Step 1: Write failing catalog tests** for surah/juz/revelation-order selection, sorting, Makkiyah/Madaniyah filters, normalized search, promoted surah IDs, empty metadata fields, and unavailable provider state.
- [x] **Step 2: Run** `node --test test/quran-catalog.test.js`. Expected: FAIL because the Quran catalog is absent.
- [x] **Step 3: Implement** catalog selectors and a scoped view for all three tabs, sort direction, metadata filters, promoted surah IDs, and honest loading/empty/error/unavailable states.
- [x] **Step 4: Add** synthetic-only fixtures for component tests; do not store real Quran text or metadata fixtures in production assets.
- [x] **Step 5: Add** localized UI copy for Indonesian, Turkish, English, and Arabic; Quran source text remains verbatim and excluded from translation.
- [x] **Step 6: Run** `node --test test/quran-catalog.test.js`. Expected: PASS.

### Task 5: Surah reader, settings, and reading continuity

**Files:**
- Create: `src/quran/reader.js`
- Create: `src/quran/footnotes.js`
- Create: `src/quran/main.js`
- Modify: `src/main.js`
- Modify: `src/quran/quran.css`
- Modify: `src/i18n.js`
- Test: `test/quran-routes.test.js`
- Test: `test/quran-entry-points.test.js`
- Test: `test/quran-reader.test.js`
- Test: `test/quran-footnotes.test.js`

**Interfaces:**
- Consumes `createQuranApi()`, `createQuranStore()`, route parsing, and catalog metadata from prior tasks.
- Produces `mountQuran({ root, pathname, locale })`, the lazy-loaded Quran entry point that dispatches catalog, reader, redirect, and not-found routes inside the existing shell.
- Produces the Quran navigation, home card, and Quran subject highlight without changing existing filtered results or global search.
- Produces a reader that loads 20 verses initially and subsequent pages on demand, records the visible verse with debounce, and supports four Arabic sizes, three translation sizes, translation visibility, and Arabic-only mode.

- [x] **Step 1: Write failing route and entry-point tests** for canonical routes, aliases, invalid paths, shared navigation, home card, subject highlight, and all four existing locales.
- [x] **Step 2: Run** `node --test test/quran-routes.test.js test/quran-entry-points.test.js`. Expected: FAIL because Quran routes and entry points are absent.
- [x] **Step 3: Write failing reader-domain tests** for the first 20 verses and subsequent page loading, source-preserved Arabic/translation, verse-key consistency, and invalid verse handling.
- [x] **Step 4: Run** `node --test test/quran-reader.test.js`. Expected: FAIL because the reader is absent.
- [x] **Step 5: Implement** reader data behavior, the shell route dispatcher, the Quran entry points, and the scoped reader view. Route-specific title/description and `translate="no"` are applied only on Quran routes.
- [x] **Step 6: Add failing tests** for Al-Fatihah/At-Tawbah basmalah suppression, Arabic-only display without changing fetched text, and debounced last-read persistence.
- [x] **Step 7: Add failing footnote tests** proving safe rendering of plain-text footnotes and rejection of script/event-handler markup.
- [x] **Step 8: Run** `node --test test/quran-reader.test.js test/quran-footnotes.test.js`. Expected: FAIL for the unimplemented behavior.
- [x] **Step 9: Implement** basmalah placement, reader preferences, safe footnote display, visible source/translator attribution, and correct `lang`, `dir`, and `translate="no"` attributes.
- [x] **Step 10: Run** `node --test test/quran-routes.test.js test/quran-entry-points.test.js test/quran-reader.test.js test/quran-footnotes.test.js`. Expected: PASS.

### Task 6: Cache compliance, responsive quality, and Phase 1A verification

**Files:**
- Modify: `public/service-worker.js` only if an explicit Quran API cache path exists or is introduced
- Modify: `test/service-worker-offline.test.js`
- Modify: `test/quran-*.test.js` only for demonstrated gaps

- [x] **Step 1: Add a regression test** proving `/api/quran/*` responses are never cached by the service worker and no Quran content is precached in the build.
- [x] **Step 2: Run** `node --test test/service-worker-offline.test.js`. Expected: PASS if the existing bypass already guarantees this; otherwise FAIL until the bypass is explicit.
- [x] **Step 3: Run** `npm test`. Expected: all existing and new tests PASS.
- [x] **Step 4: Run** `npm run build`. Expected: successful Vite production build; Quran code is split from non-Quran routes; no provider content is emitted into build assets.
- [x] **Step 5: Measure** the added Quran JavaScript gzip size. Expected: no more than approximately 60 KB, excluding provider data.
- [x] **Step 6: Preview and inspect** desktop and 320px/mobile layouts: visible keyboard focus, touch targets at least 44px, RTL line wrapping, no horizontal overflow, and readable unavailable/error states.
- [x] **Step 7: Run the existing route/regression tests** for catalog, Dersler, PDF reader, locale, and theme. Expected: PASS with no behavior change to existing pages.

## Phase 1A completion gate

Do not mark later-phase requirements complete. Phase 1A is complete only when all new and existing tests pass, production build succeeds, no Quran provider content is bundled or cached by the service worker, and the app renders either verified provider data or a clear unavailable state. Live acceptance of all 114 surahs, Kemenag resource identity, and Quran text accuracy remains blocked until the owner configures approved production credentials and performs the PRD's live content validation.
