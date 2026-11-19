# Catalog Cleanup and Four-Language UI Design

## Intent

Make the existing Maktabah Kitab catalog more focused by removing the school-book entries the user identified and only other titles that are clearly unrelated to Islam. Make the catalog, PDF reader, and Dersler experience usable in Indonesian, Turkish, English, and Arabic without changing the existing manuscript-library visual identity or altering source metadata.

## Goals

- Remove every catalog record in categories `Kelas 1` through `Kelas 12`, including entries whose titles mention Islamic studies. The current index has 377 such records across 370 unique titles.
- Beyond those categories, exclude only individually curated titles whose titles clearly establish that they are unrelated to Islam, including general-school textbooks and clearly secular works in mixed psychology, counseling, philosophy, theory, or education collections.
- Keep ambiguous titles and mixed categories. Do not remove a category merely because its name is broad or contains a subject that can have Islamic works.
- Apply exclusions to both the checked-in catalog and future Drive synchronization. Do not delete or change any source files in Google Drive.
- Translate interface text on both the catalog/reader page and Dersler page into Indonesian, Turkish, English, and Arabic.
- Preserve the established green/brass, manuscript-inspired visual system, responsive layout, and existing reader, catalog, and lesson behavior.

## Non-goals and anti-goals

- Do not translate book titles, category names, source paths, or course/collection names; preserve their original source spelling and language.
- Do not infer the contents or religious relevance of a book from its PDF, author, or broad category when the title is ambiguous.
- Do not introduce fuzzy keyword or category-wide exclusions beyond the already approved 54-category policy and the explicit Kelas rule.
- Do not alter source Drive files, add backend services, or add translation dependencies.
- Do not redesign the visual identity, remove existing catalog/reader/Dersler capabilities, or invent book metadata.

## Approaches considered

1. **Exact title curation plus hand-written UI translations (selected).** Keep the existing 54-category exclusions, add the explicit Kelas 1–12 rule, and encode additional clear non-Islamic titles as a curated exact-title list. Add a small in-repository translation dictionary for all four locales and apply it to the catalog, reader, and Dersler UI. This is precise, auditable, dependency-free, and preserves mixed-category Islamic or ambiguous books.
2. **Broad subject/category filtering plus browser translation.** This is faster initially but would remove relevant books from mixed categories and produces inconsistent translations; it conflicts with the user's selected precise policy.
3. **Translate all catalog metadata and add a translation service.** This would modify source names, require much broader curation and potentially external services; it is unnecessary for making the interface available in four languages.

## Decisions and behavior

### Catalog exclusions

- Keep the current shared `src/catalogExclusions.js` policy as the single source of truth used by catalog tests and `scripts/sync-drive-catalog.js`.
- Exclude all records whose normalized category exactly matches `Kelas 1` through `Kelas 12`. This category exception is intentional even for Islamic schoolbooks, as explicitly requested.
- Add a curated set of exact normalized titles for additional removals. Each item must be individually reviewed as clearly unrelated based on its title; title matching must be exact and must not use substring or broad keyword matching. Keep ambiguous titles. Record the resulting total from the actual checked-in catalog after implementation rather than predicting it in advance.
- Preserve the existing 54 exact-category exclusions and confirm that titles in retained mixed categories remain unless they independently match a reviewed exact title.
- Apply the same combined policy during future Drive syncs before writing `src/books.json`.

### Localization

- Add a shared, dependency-free locale module with Indonesian (`id`), Turkish (`tr`), English (`en`), and Arabic (`ar`) interface strings. The catalog/reader and Dersler pages consume the same locale and dictionary.
- Add an accessible language selector to each page's shared header area. Prefer a previously saved locale; otherwise choose the first supported language from browser preferences, falling back to Indonesian. Persist explicit user selection in local storage so it follows navigation between the catalog and Dersler pages.
- Update the document `lang` and `dir` when locale changes. Arabic uses right-to-left page direction and layout-aware styling; other locales remain left-to-right. Mixed-source titles and labels retain safe automatic text direction.
- Localize navigation, headings, buttons, filters, search prompts, empty/status messages, pagination, reader controls and notices, lesson discovery and media actions, accessibility labels, and page-level metadata that is part of the interface. Use locale-aware number formatting for counts where appropriate.
- Leave book titles, category names, Drive breadcrumbs, course/collection names, and original file metadata untouched. Translate language-option labels as interface text while retaining existing internal language values.
- Keep all current functionality, including favorites, PDF preview/download, Dersler filtering, video and offline actions, and reader safeguards.

## Constraints and implementation calls

- The project is a vanilla JavaScript/Vite site with no Git repository. Keep the existing stack and avoid new dependencies.
- Main implementation surfaces are `src/catalogExclusions.js`, `scripts/sync-drive-catalog.js`, `src/main.js`, `src/dersler.js`, `index.html`, `dersler.html`, and the existing Node test suite.
- Add focused tests for Kelas category matching, exact-title matches and non-matches, preserved ambiguous/mixed titles, sync parity, locale selection/persistence/fallback, RTL direction, and translation coverage for both pages.
- Update `PRODUCT.md` and `README.md` to document the resulting catalog count and the precise exclusion boundary.
- Validate with the test suite and production build. Check the catalog, reader, and Dersler in a narrow viewport and verify Arabic RTL without changing the approved visual direction.

## Left to the builder

- Inspect all current titles in scope and create the reviewed exact-title exclusion list; preserve ambiguous entries and avoid relying on broad scan output.
- Choose a clear, maintainable translation-key organization and wire it into existing dynamic rendering without rewriting unrelated features.
- Add narrowly targeted tests that prove both removals and important retained examples.
