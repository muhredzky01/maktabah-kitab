# Test Report — Stitch Redesign

**Date:** 30 November 2026
**Commit base:** `65fec47` (working tree contains the redesign)
**Environment:** Windows, Node via Vite 7.3.7, Chromium in the OpenCode desktop browser.

---

## 1. Automated checks

| Check | Command | Result |
|---|---|---|
| Unit/integration tests | `npm test` | **375 / 375 pass**, 0 fail, 0 skipped |
| Production build | `npm run build` | **Success** (63 modules, 43.4s) |
| Vite output | `dist/` | `index.html`, `dersler.html`, `redesign-*.css` 144.53 kB (25.22 kB gzip), `main-*.js` 94.42 kB, `dersler-*.js` 63.85 kB |
| Robots | `public/robots.txt` | Added after Lighthouse flagged a missing/invalid file; crawlers allowed, `/data/` disallowed |
| Local preview assets | `_preview*.html` | Temporary preview shells deleted before the final build |

The test suite covers catalog filtering, Quran data integrity, Quran routes, PDF readers, offline stores, saved items, theme, i18n, Mutaalaa bridge, service worker, and Worker security.

## 2. Browser checks

### 2.1 Katalog

- 48 cards rendered on page 1, 2,198 total books, 12 subject filters.
- 48 `.book-cover .cover-art` SVGs rendered.
- Hero stacked-books SVG rendered.
- Card subjects included `fikih-hukum-islam`, `tanya-jawab-islam`, `balaghah`, `quran`, etc.
- `getBookVisualSubject` correctly split four Balaghah books from the general Bahasa Arab subject.
- Filter pill computed colours matched the revised mapping (Tafsir grape, Qur'an gold, Fikih green, Tajwid/Hadis sky, Usul Fikih/Aqidah grape, Sejarah fox).
- List view: 142px card height, 128px cover, no page overflow.
- Console errors: **0**.
- Horizontal overflow: **0** at 320px, 800px, and desktop-frame widths.

### 2.2 Dersler

- 20 lesson collections, 19 generated collection SVGs plus the upgraded static Emsile cover.
- Collection covers measured 84×88 on desktop/tablet and 68×72 below 420px.
- Hero book tiles no longer cut the Arabic titles after spacing adjustment.
- No console errors.
- Horizontal overflow: **0** at 320px and 800px.

### 2.3 Study / Mutaalaa

- Six real book cards: `quduri`, `talhis`, `kafiye`, `menar`, `akaid`, `maksud`.
- Six cover bands injected, 104px high, at 320px and 1440px frame widths.
- Mobile bottom nav displayed as `grid` below 1024px.
- No console errors.
- Horizontal overflow: **0** at 320px and 1440px.

### 2.4 Theme and direction

- Light theme verified on Katalog, Dersler and Study.
- Dark theme verified on Katalog cards: dark surfaces, readable titles, covers still visible.
- Arabic locale (`ar`) verified on Katalog: `dir="rtl"`, `lang="ar"`, 48 cards, no overflow, mirrored toolbar order.

### 2.5 Accessibility audit

Lighthouse on the filtered Katalog page:

| Category | Score |
|---|---|
| Accessibility | **100** |
| Best Practices | **100** |
| SEO | 80 (missing/invalid `robots.txt`; fixed afterwards) |

One reported label-in-name issue was fixed by marking the visible saved-count badge `aria-hidden="true"`, so the button name now matches its visible label.

## 3. Viewport coverage

| Width | Method | Result |
|---|---|---|
| 320px | 320px iframe inside Chromium | Katalog, Dersler and Study fit; no page-level horizontal overflow; filter rail scrolls inside its own container |
| 800px | Direct Chromium viewport | Catalog, Dersler and Study verified; mobile nav visible |
| 1440px | 1440px iframe inside Chromium | Desktop header with 4 tabs, 3-column Study grid, wide catalog layout |
| 1920px | Not separately measured | CSS max-width containers cap the layout; no fixed-width element was found in the audited pages |

## 4. Manual visual comparison

Compared against the eight Stitch screens:

- Katalog desktop: floating pill header, four tabs, hero + stats panel, Qur'an spotlight, filter pills, tactile cards.
- Katalog mobile: compact header, fixed bottom navigation, two-column cards, horizontal filter rail.
- Qur'an desktop/mobile: shared shell and token bridge retained; no duplicate header.
- Lessons desktop/mobile: hero, filter band, collection cards, bottom navigation.
- Study desktop/mobile: header, 3-column/1-column book cards, cover bands, bottom navigation.

No automated pixel-diff was produced. Differences that remain are listed in the final report and in `docs/REDESIGN-AUDIT.md`.

## 5. Not verified

- Tauri 2 Windows packaging (not started; Electron skeleton exists in the repo but was not rebuilt).
- Physical low-end Android device performance.
- Full PDF/video playback for every one of the 2,198 books and 368 videos.
- 1920px screenshot.
- Production URL after the latest deployment (recorded separately once deployment completes).
