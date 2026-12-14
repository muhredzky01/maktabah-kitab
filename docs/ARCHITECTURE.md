# Architecture — Unified Catalog Design Layer

**Date:** 30 November 2026

## 1. Principles

- Keep the existing vanilla JS + Vite application and all routes.
- Keep the shared visual system as an override layer instead of forking page logic.
- Keep real catalog/Quran/lesson data as the only source of content.
- Keep catalog cards text-first; retain each catalog's real content and actions.

## 2. Layers

```
index.html / dersler.html / public/mutaalaa.html
        │
        ├── src/main.js ──────────────┐
        ├── src/dersler.js ───────────┤
        └── public/mutaalaa-assets/dersiam.js (prebuilt Study bundle)
                                      │
                                      ▼
                    src/style.css (legacy base)
                    src/redesign.css (design system + page overrides)
                    src/quran/quran.css (bridged tokens)
                    public/mutaalaa-assets/mutaalaa-redesign.css
```

`redesign.css` is imported after `style.css` and after the Quran module styles where relevant. It owns:

- colour, type, spacing, radius and shadow tokens;
- header, navigation, hero, Qur'an spotlight, catalog, cards, filters and dialogs;
- Lessons/Dersler layout and collection cards;
- dark theme, RTL, reduced motion and responsive breakpoints.

## 3. Design tokens

Light palette: primary `#15803D`, bright `#58CC02`, lip `#14532D`, background `#F7FBF4`, sky `#0284C7`, gold `#D97706`, fox `#EA580C`, grape `#7C3AED`.

Dark palette: background `#111611`, surface `#192019`, elevated `#1E261E`, primary bright `#58CC02`, sky `#38BDF8`, on-surface `#E2E8E0`.

Component rules:

- cards: 20–24px radius, 2px border, 4–5px bottom lip;
- buttons/inputs: 16px radius;
- filter pills: fully rounded, 2px border, bottom lip;
- motion: 120ms press, 180ms lift, 240ms surface;
- focus: 3px `#0B63CE` ring with offset;
- touch targets: at least 44×44px;
- reduced motion disables animation and transition durations.

## 4. Text-first catalog cards

- Kitab cards show real subject/language labels, the book title, and the existing read/save actions.
- Dersler collections show their real title and item count; video, PDF, and resource controls stay unchanged.
- Mutaalaa keeps its compact subject badges, titles, and study actions without decorative book-cover artwork.
- The removed cover generators and Study cover injector are not part of the runtime.

## 5. Data flow

1. `loadCatalogBooks()` fetches the two real catalog JSON files.
2. `catalog.js` filters, searches, sorts and paginates.
3. `main.js` renders 48 text-first cards from the book metadata.
4. Lesson collections render their title and count when their disclosure is created.
5. Quran routes lazy-load their module and static `/data/quran/v1` files.
6. Saved items and reading history remain in the existing stores and keys.

No new backend, API, or copied dataset was introduced.

## 6. PWA and offline

- `manifest.webmanifest`: background `#F7FBF4`, theme `#15803D`, standalone display.
- Service worker shell precaches the redesigned CSS/JS through the existing build pipeline.
- Offline PDF/video stores and their limits are unchanged.
- Quran responses are still never cached by the service worker.

## 7. Why a CSS override layer

Replacing every component would risk losing:

- Drive and Cloudflare PDF/video routing;
- Quran lazy loading and verified data;
- saved-item typing and migration;
- offline storage behaviour.

The override layer keeps those contracts intact while replacing the visual language.
