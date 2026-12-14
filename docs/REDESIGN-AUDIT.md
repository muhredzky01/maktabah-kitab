# Redesign Audit — Bright Duolingo Modern

**Date:** 30 November 2026
**Reference:** `MASTER-PRD-STITCH-REDESIGN-KITAB-DERS-MAKTABAH.md` and the eight Stitch screens in `stitch_duolingo_modern_maktabah_webapp.zip`.

---

## A. Summary

The live product now uses one shared design system across Katalog, Al-Qur'an, Lessons/Dersler and Study/Mutaalaa:

- exact Stitch palette and dark tokens;
- Bricolage Grotesque / Fredoka / DM Mono / Amiri;
- floating pill header and four-tab navigation;
- fixed mobile bottom navigation;
- tactile 2px+lip cards, pills, buttons and inputs;
- local subject-themed SVG cover illustrations;
- preserved data, routes, PDFs, videos, bookmarks, progress and offline stores.

Pages changed: catalog shell, hero, Qur'an spotlight, catalog cards/list/subject views, dialogs, Lessons hero and collection cards, Study shell and cards.

## B. Audit results

| Route | Access | Screenshot | Features checked | Finding |
|---|---|---|---|---|
| `/` | OK | Desktop + mobile | Search, filters, sort, pagination, grid/list, covers, saved filter | No console errors; overflow 0 |
| `/index.html` | OK | Mobile 320 | Same as `/` | Overflow 0 |
| `/quran` | OK | Earlier audit + shell | Chapters, juzs, search, bookmarks | Existing Quran logic intact |
| `/quran/surah/1` | OK | Earlier audit | Reader, translation, bookmarks, study mode | No rewrite |
| `/quran/mushaf` | OK | Earlier audit | 604 pages | No rewrite |
| `/quran/tafsir` | OK | Earlier audit | PDF + OCR pages | No rewrite |
| `/dersler.html` | OK | Desktop + mobile | Hero, filters, 20 collections, videos, PDFs, Telegram | No console errors; overflow 0 |
| `/mutaalaa.html` | OK | Desktop + mobile | Six books, cover bands, save bridge, bottom nav | No console errors; overflow 0 |

## C. Design gaps before/after

| Area | Before | After |
|---|---|---|
| Header | Simple bar, small tabs | Floating pill header, icon tabs, active lip, actions grouped |
| Mobile nav | Page-specific or absent | One fixed four-tab nav on all four surfaces |
| Hero | Text-only plus simple stats | Bright hero, calligraphy panel, stacked-books art, real stats |
| Qur'an entry | Small text link | Full-width spotlight card with Arabic ornament and CTA |
| Cards | Small tonal blocks, generic ornament | 128px subject illustrations, category/language pills, lip buttons |
| Filter pills | Plain chips | Rounded tactile pills mapped to subject colours |
| Lessons | Text summaries | Illustrated collection covers, consistent course rows |
| Study | Prebuilt visual style | Bridged tokens, fonts, radii, pill header, cover bands |
| Dark mode | Basic | Tokenised dark surfaces, bright primary, readable covers |
| RTL | Partly mirrored | Full `dir` handling, mirrored controls, no overflow |

## D. Cover illustrations

### Catalog subjects

| Subject | Accent | Concept |
|---|---|---|
| Fiqih & Hukum Islam | Green `#15803D` | Scales / rule balance |
| Tafsir | Grape `#7C3AED` | Layered pages |
| Al-Qur'an | Gold `#D97706` | Mushaf + star |
| Hadis / Usul Hadis | Sky `#0284C7` | Sanad nodes |
| Tajwid & Qira'at | Sky `#0284C7` | Wave lines |
| Aqidah & Kalam | Grape `#7C3AED` | Star geometry |
| Bahasa Arab | Sky `#0284C7` | Speech / grammar |
| Sarf (metadata match) | Fox `#EA580C` | Word transformation arrows |
| Balaghah (metadata match) | Gold `#D97706` | Pen |
| Sejarah & Tarikh | Fox `#EA580C` | Arch |
| Dakwah | Green `#15803D` | Broadcast |
| Tanya Jawab Islam | Sky `#0284C7` | Question |
| Review | Slate | Bookmark fallback |

### Lessons

Amsilah/Bina → fox transform; Maksud → fox transform; Talhis (Balaghah) → gold pen; Awamil/Kafiyah → sky branch/grid; Kuduri → green scales; Akaid → grape star; Menar (Usul Fikih) → grape arch; Izhar → sky waves; Mektubat → grape layers; Telegram/collection → sky broadcast.

### Study

Quduri → green scales; Talhis → gold pen; Kafiye → sky grid; Menar → grape arch; Akaid → grape star; Maksud → fox transform.

### Assets

- `src/coverArt.js` — catalog, lesson and hero SVGs.
- `public/mutaalaa-assets/study-covers.js` — Study card bands.
- `src/redesign.css` — card/cover sizing and subject accents.
- No external image URL, no generated Arabic text, no invented religious quotation.

## E. Testing

- `npm test`: 375/375 pass.
- `npm run build`: success.
- Browser: 320 / 800 / 1440 widths; light, dark and Arabic RTL; Katalog, Dersler and Study.
- Console: 0 critical errors on audited pages.
- Lighthouse: Accessibility 100, Best Practices 100, SEO 80 (robots file fixed afterwards).
- Full details: `docs/TEST-REPORT.md`.

## F. Limitations

- Tauri 2 Windows app not implemented; the existing Electron skeleton was not rebuilt.
- Study covers are injected around the prebuilt bundle by a small observer; the bundle itself is not rewritten.
- Not every PDF/video was opened individually.
- 1920px was not screenshotted; the layout is capped by max-width containers.
- Physical low-end device performance was not benchmarked.
- No automated image-diff against Stitch; comparison was manual against the eight screens.

## G. Status

**Completed for the web redesign**, with the documented limitations above. Tauri packaging remains open.
