# Feature Mapping — Bright Duolingo Modern Redesign

**Date:** 30 November 2026
**Scope:** Katalog Kitab, Al-Qur'an, Lessons/Dersler, Study/Mutaalaa, shared shell, PWA.

This file maps every visible route and feature to its real implementation. No counts, URLs, or content in the redesign are placeholders.

---

## 1. Shared application shell

| Area | Implementation | Behaviour |
|---|---|---|
| Desktop header | `src/main.js` `#site-header`, `src/redesign.css` | Brand, 4 navigation tabs (Katalog, Qur'an, Lessons, Study), locale selector, sound toggle, theme toggle, saved counter. |
| Mobile bottom nav | `src/main.js`, `dersler.html`, `public/mutaalaa.html` | Fixed 4-tab navigation below 1024px with `aria-current="page"`. |
| Theme | `src/themeToggle.js` | Light/dark persisted under `maktabah-theme-v1`, all redesign tokens have dark variants. |
| Locale | `src/i18n.js` | Indonesian, Turkish, English, Arabic; switches `lang`/`dir`, updates `data-i18n` nodes and accessible names. |
| Fonts | `index.html`, `dersler.html`, `public/mutaalaa.html` | Bricolage Grotesque, Fredoka, DM Mono, Amiri; display=swap, system fallbacks. |
| PWA | `public/manifest.webmanifest`, `src/pwa.js`, service worker | Installable standalone shell, cached app assets, offline PDF/video stores unchanged. |

## 2. Katalog Kitab — `/` and `/index.html`

| Feature | Status | Notes |
|---|---|---|
| Hero panel | Working | Real 2,198-book count, 114 surahs, and 12 subjects in a text-first layout. |
| Qur'an entry card | Working | Links to `/quran`; no invented metadata. |
| Shared search | Working | Reads/writes `?q=`; matches title, category, and folder path. |
| Subject filters | Working | 12 approved subjects from `catalogSubjectIds`; colours follow PRD §6.3. |
| Saved-only filter | Working | Uses the shared saved-item store, not a second bookmark list. |
| Sorting | Working | Title A–Z/Z–A and newest/oldest via real fields. |
| Grid/list views | Working | Both views use the same data and reader actions. |
| Pagination | Working | 48 books per page, 2,198 books total, no fabricated pages. |
| Book cards | Working | Category/language labels, real title, and read/save actions; no decorative cover art. |
| Book reader | Working | Existing PDF.js/Drive preview behaviour preserved; offline PDFs still supported. |
| Reading history | Working | Local history with reopen/remove actions. |
| Saved dialog | Working | Shared saved books plus Quran/lesson items; invalid IDs stay unavailable. |

## 3. Al-Qur'an — `/quran` and sub-routes

| Feature | Status | Notes |
|---|---|---|
| Catalog | Working | Provider-approved `/data/quran/v1` metadata only. |
| Reader | Working | Surah:ayah routes, verified Arabic text, translation, bookmarks, study mode. |
| Mushaf | Working | 604-page mushaf view and page navigation. |
| Tafsir | Working | Ibn Kathir / Qurtubi / Tabari PDFs and OCR pages as already built. |
| Search / compare / bookmarks | Working | Existing Quran module routes and storage; no audio surface. |
| Redesign | Working | Shared tokens, header and mobile nav; Quran CSS is bridged, not rewritten. |

## 4. Lessons / Dersler — `/dersler.html`

| Feature | Status | Notes |
|---|---|---|
| Hero | Working | Real lesson/file/Telegram counts in a text-first layout. |
| Category pills | Working | `Semua materi`, Amsilah, Bina, Maksud, Awamil, Kafiyah, Akaid, Amali, etc. |
| Course collections | Working | 20 disclosures; Emsile and cloud courses keep their real lesson counts. |
| Collection summaries | Working | Real collection title and item count; no decorative cover art. |
| Video lessons | Working | Paged rendering inside expanded courses, progress, offline video saves. |
| Mektubat PDFs | Working | Three cilt, search by cilt/Mektub, in-app reader and download. |
| Telegram resources | Working | Only verified HTTPS invitations, grouped by real category. |
| Saved items | Working | Typed Dersler favourites for videos, PDFs and Telegram resources. |

## 5. Study / Mutaalaa — `/mutaalaa.html`

| Feature | Status | Notes |
|---|---|---|
| Prebuilt Study app | Preserved | `dersiam.js` behaviour is untouched; only tokens, fonts, radii and navigation are overlaid. |
| Book cards | Working | Six real books: Quduri, Talhis, Kafiye, Menar, Akaid, Maksud. |
| Book cards | Working | Six real books with compact subject badges, metadata, and study actions; no decorative cover art. |
| Mobile nav | Working | Static 4-tab bottom nav below 1024px. |
| Save bridge | Preserved | `maktabah-link.js` still saves/opens a kitab from the Study workspace. |

## 6. Catalog visual treatment

| Catalog | Presentation |
|---|---|
| Kitab | Text-first book cards with subject/language labels and existing read/save actions. |
| Dersler | Text-first collection summaries; video, PDF, and resource actions remain intact. |
| Mutaalaa | Compact subject badges and book metadata without decorative cover bands. |

The removed SVG cover generators and Study cover injector are not loaded by any catalog.
