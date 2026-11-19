# Katalog Al-Qur'an — Design

## Intent

Deliver the Quran experience requested in the latest conversation and
`PRD-LITE-AL-QURAN.md`, using the supplied `quran-uthmani.txt` as the Arabic
source, `id.indonesian.txt` as the Indonesian verse translation, and the
supplied Al-Qurthubi, Ath-Thabari, and Ibnu Katsir books as page-based tafsir
sources. The feature is native to Maktabah Kitab and uses static data rather
than displaying or replacing source PDFs.

The Arabic Quran and translation are displayed per ayah. Tafsir is displayed
per source page in a separate, independently navigable reading mode. Readers
can choose any of the three tafsir sources; Ibnu Katsir is selected by
default. Tafsir pages are not automatically associated with the currently
selected ayah.

Start Arabic content at Surah Al-Fatihah. Exclude all pre-Fatihah material.

## Goals

- Preserve the supplied Uthmani text and validate all 114 surahs and 6,236
  ayahs before producing static data.
- Display the supplied Indonesian translation alongside its matching ayah,
  with accurate source attribution and provenance.
- Provide page-by-page text for each tafsir source with source, volume, PDF
  part, and page provenance. Never infer an ayah-to-page relationship.
- Let readers switch among Al-Qurthubi, Ath-Thabari, and Ibnu Katsir, with
  Ibnu Katsir as the default selection.
- Use local, build-time OCR for tafsir PDF pages without usable text layers;
  run a representative quality pilot before processing the full corpus.
- Keep original PDFs out of the deployed runtime. Load static text lazily,
  show OCR provenance and uncertainty, and never describe machine output as
  human-corrected or verified.
- Preserve the existing Maktabah catalog, navigation, Dersler, PDF reader,
  locale/theme controls, and user data.

## Non-goals

- Audio, remote Quran embeds/scraping, external APIs, or a PDF overlay as the
  Quran reader.
- Automatic ayah-to-tafsir-page mapping or word-level translation/tafsir.
- AI-authored, corrected, translated, normalized, summarized, or completed
  Quran, translation, or tafsir text.
- Uploading source PDFs or OCR content to a remote OCR service.
- Changes to the existing book catalog's reflowed-text policy.
- Deployment.

## Current state and constraints

- The site is a Vite application using vanilla JavaScript modules, a shared
  `src/main.js` shell, CSS, four UI locales, and `node --test`. `pdfjs-dist`,
  Tesseract.js, local Indonesian/Arabic models, and the rasterizer are
  installed as local build dependencies.
- The Quran catalog, per-ayah reader and search, independent page-based
  tafsir reader, and static same-origin data client are integrated. Legacy
  Quran API routes have been retired. Full static corpus generation is still
  running; final page counts and deployment-output checks remain open.
- The project copy of `PRD-LITE-AL-QURAN.md` is the v4.0-lite file supplied
  for this work. The user's later instructions supersede its Arabic-source
  and OCR restrictions: use the supplied Uthmani text, and locally OCR the
  tafsir pages after a representative quality pilot.
- The supplied Arabic source has 114 ordered surahs and 6,236 ayahs, starts
  at 1:1, and ends at 114:6. Preserve its raw text, including source-specific
  diacritic variants. The exact source SHA-256 is
  `691da5e891527d558882c388704f51fc1a87b99591951e707e47eefd562dd345`.
- The supplied `id.indonesian.txt` has 6,236 valid verse records after
  excluding metadata/comment lines. Its header identifies the Indonesian
  Ministry of Religious Affairs and Tanzil.net. The copied source
  SHA-256 is
  `f5044e5de517646ac056d0c32843a61b4e7d07d47e941f7835b0412400b40473`;
  the normalized parsed-record SHA-256 is
  `b7741eaef7d43256c718a71e0adfa9cd368125db5cd37b97aa52fa36c5bb63c8`.
  The owner confirms permission to publish/redistribute this translation
  and the supplied tafsir materials on the site; permission documents have
  not been attached or independently reviewed. Proceed on this owner-
  confirmed basis, preserve attribution, and do not claim independent
  rights verification.
- Static surah and juz metadata will come from Tanzil's official
  `quran-data.xml` (metadata v1.0, `https://tanzil.net/res/text/metadata/quran-data.xml`).
  Its root declares `license="cc-by"` and `(C) 2008-2009 Tanzil.info`;
  the metadata documentation is at `https://tanzil.net/docs/Quran_Metadata`.
  Preserve the source file and its hash, credit Tanzil, and record the
  license as declared without inferring an unspecified CC BY version.
- The local tafsir audit found:

  | Source | PDF files/pages | Usable text layer | Pages needing OCR fallback |
  |---|---:|---:|---:|
  | Al-Qurthubi | 20 / 18,327 | 18,277 pages | 50 |
  | Ath-Thabari | 26 / 24,884 | 24,878 pages | 6 |
  | Ibnu Katsir | 36 parts / 4,865 pages | 0 pages | 4,865 |

- No explicit ayah mappings were found in the initial conservative audit.
  This no longer blocks page-based tafsir because the reader must not infer
  verse-page relationships.
- The PDFs total approximately 2.04 billion bytes and remain local inputs,
  never runtime assets. Exact publisher, edition, printed-page conventions,
  and required attribution still need to be recorded from source material.
- The owner has authorized local OCR. Use an OCR pilot on representative
  pages before full processing. If the pilot is not legible enough for the
  intended use, stop and report the evidence rather than processing the
  complete corpus.
- The workspace is folder-backed without Git metadata. Work must stay
  non-destructive and must not deploy the site.

## Approaches considered

1. **Static native text with local source processing — selected.** Parse the
   Arabic and translation files, extract available PDF text, and use local
   OCR only for pages without usable text. Store per-ayah Quran/translation
   and per-page tafsir in versioned static data. This supports the requested
   native reader and avoids serving 2.04 GB of source PDFs. The tradeoff is
   that OCR output must be clearly disclosed and uncertain pages must remain
   visibly uncertain.
2. **Serve the source PDFs in an embedded or overlay reader — rejected.**
   This does not meet the native static-text requirement and would make the
   Quran text and translation difficult to read as integrated ayah records.
3. **Runtime Quran/tafsir API or remote OCR — rejected.** This conflicts with
   the static-data direction and would make content availability depend on
   external providers or upload private source files.

## Design

### Source processing and quality controls

- Build a local generator that performs no network requests. Validate the
  Arabic source as 114 ordered surahs and 6,236 unique, nonempty ayahs. Parse
  the translation file after removing metadata/comment lines, then validate
  its 6,236 ordered surah/ayah keys against the Arabic source. Preserve both
  text sources exactly; never silently normalize religious text.
- Use the translation's supplied attribution and record its input hash,
  parser version, row count, and owner-confirmed publication permission in
  the manifest. Do not claim the permission document was inspected.
- For Qurthubi and Thabari, extract selectable text from each page. Apply
  local OCR only to pages whose text layer is absent or unusable. For Ibn
  Kathir, OCR the page images locally after the pilot passes.
- Before full OCR, choose readable, text-bearing sample pages across the Ibn
  Kathir PDF parts and the missing-text pages in Qurthubi/Thabari. Compare
  OCR against the local source page images. Record the chosen OCR engine,
  version, language packs, settings, sample coverage, and observed errors.
  Do not auto-correct OCR output or use an AI model to fill gaps.
- Preserve page boundaries. Each record includes stable source ID, logical
  volume, PDF part/file, one-based PDF page number, extracted text,
  extraction method (`pdf-text`, `ocr`, or `unavailable`), and applicable
  OCR confidence/quality status. Retain the source file hash and record
  generation metadata.
- Use the PDF page number as the reliable navigation index. Show printed
  page numbers only when independently verified; never infer or fabricate
  them. Preserve the mapping from split PDF parts to their logical source
  volumes when it is explicit in the supplied folder/file naming.
- Show OCR text even when confidence is low, as requested, but identify it
  as machine-generated. Mark low-confidence pages with a clear warning.
  Confidence thresholds must be established and documented from the pilot;
  a confidence score is not proof of correctness. A blank or unreadable page
  is explicitly marked unavailable rather than filled with guessed text.
- Label selectable PDF text as extracted source text; do not imply that it
  has been manually compared to the scan. No extracted/OCR text is described
  as human-reviewed unless that review actually occurs and is recorded.
- Record source titles/editions when verifiable, attribution, permission
  status, page counts, source hashes, and extraction/OCR statuses in a
  manifest. If source pages do not establish an edition, publisher, or
  printed-page number, omit that unsupported field and identify the source
  using its supplied folder/file name; the one-based PDF page remains the
  navigation fallback. Keep the owner-confirmed permission claim distinct
  from independently verified documentary evidence.

### Static data and loading

- Generate `public/data/quran/v1/manifest.json`, per-surah Quran/translation
  data, and per-source/per-volume tafsir page data. Include all source pages
  in the page inventory, including pages explicitly marked blank or
  unavailable; never silently omit a page.
- Each ayah record contains its stable surah/ayah key, unchanged Arabic
  source text, and the matching Indonesian translation with attribution.
  Tafsir page records remain independent and have no inferred ayah key.
- Load only the requested surah and selected tafsir volume/page chunk.
  Do not eagerly fetch all tafsir pages. Quran and tafsir text remain in
  static same-origin files; they are never written to localStorage.
- Do not bundle the source PDFs, OCR page images, or PDF viewer into the
  Quran feature's runtime data. The existing book PDF reader remains
  unchanged.
- Include hashes, page and verse counts, per-source coverage/status counts,
  source attribution, and measured output sizes in the manifest. Fail the
  generator on inconsistent counts, duplicate/missing page keys, changed
  source hashes without deliberate regeneration, or malformed records.

### Reader experience

- Preserve the existing Maktabah shell, current Quran routes, design
  tokens, language/theme behavior, and existing reader features where they
  meet the Lite PRD.
- **Visual direction — Ruang baca tenang (owner-selected):** use one
  reading column with compact source, volume, and page controls above the
  text. The text is the visual priority; provenance and OCR status remain
  easy to find without competing with it. Reuse the current Maktabah palette,
  typography, and quiet reader surfaces. Do not add a side rail or decorative
  facsimile/page treatment.
- The Ayat view displays Arabic and its matching Indonesian translation per
  ayah. Do not include material before Al-Fatihah.
- The Tafsir view has a source selector for Al-Qurthubi, Ath-Thabari, and
  Ibnu Katsir, with Ibnu Katsir selected by default. It provides independent
  volume and page navigation; changing the current ayah does not guess or
  change the tafsir page.
- Show source title/edition where known (otherwise the supplied folder/file
  name), volume, PDF part, PDF page number, extraction method, and OCR
  uncertainty. Use an explicit unavailable state for pages with no readable
  text. Clearly distinguish OCR from selectable text extraction.
- Use safe text-node rendering, keyboard-operable controls, visible focus,
  responsive layouts, and localized labels for Indonesian, Turkish,
  English, and Arabic. Arabic content must render with correct direction.
- Keep Quran bookmarks, reading position, and preferences in the existing
  namespaced local storage. Do not persist Quran, translation, or tafsir
  source text there.
- Remove the superseded Quran API/provider routes and setup code only after
  the static loader and reader are ready. Keep the `/quran` app-shell route;
  ensure no Quran serverless function or secret configuration remains.

## Verification and release gates

- Validate 114 surahs, 6,236 Arabic ayahs, 6,236 matching translations,
  source hashes, ordered keys, exact source-text preservation, and
  attribution in focused tests.
- Validate the complete tafsir page inventory for all three sources.
  Every page must have a text record or an explicit blank/unavailable status.
  Test per-page provenance, OCR labels/warnings, confidence status, no
  guessed ayah mapping, and independent source/volume/page navigation.
- Test static loading, missing/malformed data, retryable failures, safe
  rendering, source switching, Ibn Kathir default selection, and storage
  failures without remote-provider fallback.
- Run focused Quran tests, the full `npm test`, and `npm run build`. Measure
  generated data and JS sizes rather than estimating them. Verify no source
  PDFs, OCR images, API functions, or secrets appear in deploy output.
- Manually inspect representative Arabic/translation records and OCR sample
  pages. Do not claim every tafsir page has been human-verified.
- Do not deploy. Preserve exact source/edition/attribution and permission
  status. Do not claim independent rights verification beyond the owner's
  statement.

## Decisions and open data dependencies

- **Owner-selected:** per-ayah Arabic and translation; per-page tafsir;
  independent volume/page navigation; no guessed ayah-page mappings; all
  three tafsir choices; Ibn Kathir default; local OCR pilot before full OCR;
  static text rather than PDFs in the runtime; uncertain OCR pages shown
  with warnings; verified static Tanzil metadata with attribution; no
  deployment.
- **Owner-confirmed:** permission to publish/redistribute the supplied
  Indonesian translation and tafsir materials on this site, and
  authorization for local OCR. Permission evidence has not been attached or
  independently reviewed; implementation proceeds on the owner's
  confirmation and makes no independent rights-verification claim.
- **Builder call:** use the existing `pdfjs-dist` for PDF text and page
  rendering, `@napi-rs/canvas` for local rasterization, and `tesseract.js`
  with locally installed Indonesian and Arabic trained-data packages for
  OCR. No OCR work or language-data request may leave the machine. Select
  representative pilot pages and derive/document confidence warnings from
  that pilot before full OCR.
- **Must be recorded from the supplied source material when available:**
  exact tafsir titles/editions, publisher/editor, required attribution, and
  printed-page numbering. If a detail cannot be established, omit it and
  retain the supplied folder/file name plus PDF page number. Do not invent
  missing bibliographic information.
