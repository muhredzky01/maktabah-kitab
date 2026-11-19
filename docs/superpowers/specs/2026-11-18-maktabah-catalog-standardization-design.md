# Maktabah Catalog Standardization — Design

## Intent

Standardize discovery, saved-item access, resume behavior, and responsive
interaction across Katalog Kitab, Al-Qur'an, Dersler, and Belajar without
flattening their distinct reading and learning workflows. The audience is
readers using the existing Maktabah site on desktop and low-end Android
phones. The latest user PRD is the source of scope; the audit baseline is in
`PRD-Audit-Awal-Katalog.md`.

The site should feel like one Maktabah library leading into four different
forms of study. Its existing green, cream, yellow, typography, and tactile
controls remain the visual source of truth.

## Goals

- Reuse the current Maktabah shell, tokens, components, localization, and PDF
  reader wherever technically compatible.
- Give each area relevant, consistent search/filter/sort, saved, resume,
  progress, loading, empty, error, and recovery affordances.
- Use a typed shared saved-item model with stable IDs. The global count covers
  catalog-level saved items across all four areas; individual Quran ayah
  bookmarks remain separate and do not inflate that count.
- Preserve existing local data and behavior. Add adapters/migrations only
  where required and tested; never create progress percentages without a
  valid underlying position or completion value.
- Fix observed horizontal clipping at 390x844 and preserve usable keyboard,
  touch, theme, and language behavior.
- Keep all Quran Arabic and translation source text unchanged.
- Show tafsir only from original PDF pages, never from OCR text or generated
  PDFs. Stop at any tafsir source page whose original PDF is unavailable.
- Do not deploy.

## Non-goals and anti-goals

- Do not replace every area with one generic catalog or remove its distinct
  reader/study workflow.
- Do not redesign the Duolingo-inspired Maktabah visual identity or add a
  parallel token system.
- Do not rewrite the compiled Belajar bundle/styles, add a UI dependency, or
  invent metadata, cover art, authors, levels, durations, or progress.
- Do not add accounts, server persistence, cross-device synchronization, or
  automatic downloads.
- Do not alter global navigation, language selection, dark mode, Quran text,
  translation, or the meaning of the saved count without explicit review.
- Do not deploy or convert OCR content into PDF files.

## Selected approach

The user selected **one shell and shared patterns, with each area remaining
distinct**.

1. **One shell, shared patterns, distinct areas — selected.** Reuse the
   existing shell and design tokens, build only the small shared data/UI
   seams needed for catalog saves and resume, and adapt each area's own
   controls and item types. Keep Quran, video/PDF, and Belajar study readers
   native. This best satisfies parity while respecting real differences.
2. **One generic configurable catalog.** It would make cards and filter
   panels look maximally uniform, but risks forcing irrelevant controls and
   adding abstraction around unrelated Quran, lesson, and study data.
3. **Area-by-area visual fixes with separate stores.** It is the lowest-risk
   short-term route, but leaves shared saved/resume behavior and data
   integrity unresolved, so it does not meet the PRD's foundation.

## Constraints and existing system

- The project is a vanilla JavaScript/Vite site with `node --test`; add no
  dependency.
- `DESIGN.md` is the visual source of truth. Use its Plus Jakarta Sans,
  Baloo 2, Amiri, and existing green/cream/yellow tokens, with visible focus,
  reduced-motion support, readable contrast, and >=44px touch targets.
- The main catalog and Dersler use the shared Maktabah shell. The Quran is
  integrated locally but `/quran` is 404 on the current public deployment.
- Belajar at `/mutaalaa.html` is a separate compiled app. Existing approved
  design documentation requires `public/mutaalaa-assets/dersiam.js` and
  `dersiam.css` to remain byte-identical; add only a safe, additive bridge
  after verifying its DOM seam. Preserve its six-book study, exam, and read
  flows and independent theme/session state.
- The existing `src/pdfReader.js` is the shared PDF reader when compatible.
  Keep remote-only PDFs and existing offline safeguards honest.
- Existing state includes catalog reading history, Quran bookmarks/position,
  Dersler favorites/progress/offline files, and Belajar session/progress.
  Namespaces and compatibility adapters must preserve every existing record.
- Audit screenshots are in the session's `files/prd-baseline/` directory at
  1280x900 and 390x844. They show horizontal clipping on all four local
  areas; mobile overflow is a required measurable fix.
- The original PDFs for Al-Qurthubi volume 11 and Ibnu Katsir volume 1 part 3
  were not found in the audited sources. Do not synthesize replacements.

## Design and interaction

### Shared pattern

Keep the existing header and page identity. Within each catalog, align the
placement and behavior of search, relevant filters, reset, saved state,
resume, and result feedback. Use type-specific item presentation and actions;
do not make Quran verses, video courses, PDFs, and study books look or behave
as if they were interchangeable.

### Saved items

- Stable typed records identify catalog-level entities. Initial types are
  books, Quran catalog entries (surah/juz), Dersler lessons/files/collections,
  and Belajar books; use the existing IDs where available.
- The global count represents the number of saved catalog-level entities
  across those areas. Quran ayah bookmarks remain in their current separate
  model and count.
- Keep old saves readable and actionable. Any adapter must be idempotent,
  preserve originals until verified, handle malformed storage explicitly, and
  have focused migration tests.
- Do not silently include reader pages, progress records, or every Quran
  ayah in the global count.

### Resume and progress

- Resume to the exact saved book/PDF page, Quran surah/ayah, video position, or
  supported Belajar session position.
- Store progress only when a real position/completion value exists. Omit
  percentages where total length or completion semantics are unavailable.
- Keep offline-download state distinct from saved catalog state.

### Tafsir and data integrity

- Retain original PDF navigation and the shared PDF reader where compatible.
- Do not render OCR text as tafsir under the new PDF-only requirement.
- Preserve existing OCR artifacts unless explicitly asked to delete them;
  they are not a substitute for missing originals.
- Mark missing original-source pages as unavailable and report the exact
  source needed. The phase that needs a missing PDF remains blocked until the
  owner supplies it.

### Visual direction and accessibility

- Direction: a calm, tactile Maktabah library frame with domain-specific
  reading/study controls. Keep the existing visual character; do not create a
  new brand, generic SaaS card system, or decorative side rail.
- Idea: original volumes become a clear route through distinct kinds of
  study, without making those kinds look identical.
- On mobile, controls wrap or stack within the viewport; no horizontal
  scrolling/clipping. Preserve Arabic RTL and mixed-script titles.
- Keep semantic links/buttons, accessible names, keyboard operation, visible
  focus, reduced motion, and explicit loading/error/retry feedback.

## Phases and acceptance

1. **Foundation and parity:** typed shared saved-item store/adapters,
   count/list behavior, route-safe navigation, and relevant common
   saved/resume affordances. Verify legacy data survives.
2. **Catalog and Quran reader:** align search/filter/sort and mobile patterns
   while retaining domain controls; verify all Quran text remains unchanged.
3. **Tafsir PDF:** switch to original PDF pages only. This phase is blocked
   for the absent originals identified above; no OCR-to-PDF workaround.
4. **Optional work:** not included without a separate user decision.

Each completed phase is reported separately. Acceptance for each phase:

- Run the focused existing/new tests, `npm test`, and `npm run build`.
- Compare before/after screenshots on the same desktop/mobile viewports.
- Exercise tap, scroll, search, combined filters, reset, back navigation,
  save/unsave, resume, theme, language, and relevant error/empty/retry states.
- Test CPU 4x and slow-network behavior when browser tooling supports it;
  report limitations rather than claiming unrun checks.
- Check that unrelated catalogs, Arabic/translation content, storage,
  localization, and reader behavior do not regress.

## Decisions and builder calls

- **User decision:** total catalog-level saved entities across all four
  areas; individual Quran ayah bookmarks remain separate.
- **User decision:** shared shell/patterns with area-specific workflows.
- **Builder call:** use each domain's existing stable item ID; keep progress,
  bookmarks, and offline media in separate namespaces and adapt them into the
  shared UI only when a safe seam is verified.
- **Builder call:** if the Belajar bundle has no stable accessible seam for an
  affordance, leave its internal bundle untouched and report that parity gap
  instead of editing compiled assets.
- **Blocked input:** original PDFs for Al-Qurthubi volume 11 and Ibnu Katsir
  volume 1 part 3 are needed before implementing those Tafsir PDF portions.
