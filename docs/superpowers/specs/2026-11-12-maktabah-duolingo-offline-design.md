# Maktabah Kitab: Duolingo-Inspired UI and Per-Book Offline Reading

## Intent

Redesign the existing Maktabah Kitab catalog, Dersler page, and reader using the supplied Duolingo lesson video and written visual brief. Preserve the library's real titles, content, catalog data, and existing interactions. Readers should see the first page of a supported cloud PDF quickly and may explicitly save one supported kitab or video at a time for use offline.

## Goals

- Apply the supplied bright, rounded, tactile visual language across the header, catalog, Dersler, lesson controls, and full-screen reader.
- Keep all existing catalog data, source text, titles, counts, filters, sorting, favorites, video playback, contents navigation, zoom, and downloads intact.
- Keep Arabic and Turkish text readable, preserve RTL behavior, and provide keyboard focus, accessible labels, reduced-motion support, and responsive layouts.
- Keep first-page PDF rendering progressive: show the first page as soon as its required bytes arrive; do not wait for or fetch the whole PDF before displaying it.
- Add an explicit per-kitab offline save/remove action for PDF sources that can be safely fetched and stored by the browser. Keep the existing per-video offline save behavior.
- Show clear save progress, completion, unavailable-source, storage-quota, and failure states. Do not silently claim that an unsaved item is available offline.
- Use the existing Vite/JavaScript stack and IndexedDB patterns; add no framework or dependency.

## Non-goals

- Do not change or rewrite catalog metadata, titles, page contents, subject classifications, translations, or source files.
- Do not copy Duolingo logos, characters, illustrations, proprietary fonts, or artwork. Use original kitab-themed covers and existing assets.
- Do not introduce invented XP, streaks, hearts, lesson completion, ratings, or other unsupported content.
- Do not download the full collection automatically or migrate Google Drive files to Cloudflare.
- Do not generate reflowed text editions or OCR content as part of this redesign.

## Approaches

1. **Style the existing app and add per-item offline saving (selected).** Keep the current catalog, page structure, handlers, and PDF.js reader; apply the supplied design through CSS and only add markup where a new control needs it. Render remote PDF pages progressively and store an individual PDF only after the reader presses “Simpan offline.” This preserves behavior and avoids collection-wide downloads.
2. **Rebuild the pages and reader around new components.** This permits a larger structural rewrite but increases regression risk and conflicts with the instruction to preserve all current data and functions.
3. **Move every Drive PDF to Cloudflare before adding offline saving.** This could create one consistent media path, but it changes storage, transfer, permissions, and cost exposure; the user explicitly chose not to migrate Drive files.

## Confirmed decisions

- The written Duolingo-inspired visual brief and supplied lesson video define the design direction. Keep Maktabah Kitab branding and use no Duolingo-owned assets.
- The target includes Dersler, catalog grid/list, and the full-screen PDF reader, not only the landing page.
- Use a bright green/blue/yellow palette, rounded controls/cards, tactile lower borders, Nunito where available, and Arabic-capable font fallbacks.
- Preserve existing DOM hooks used by JavaScript. Prefer CSS changes; any required new markup must leave existing IDs, data attributes, event listeners, and behavior intact.
- Saving a kitab is explicit and per item. Opening a kitab must not wait for that full-file save.
- Preserve the existing per-video offline workflow; Telegram invitation links are not downloadable video files.
- Keep the service worker focused on the app shell. Store large media only following an explicit item-level save action.
- Tests cover the reader's first-page/progressive-open behavior and the offline-save public interface, plus existing catalog and Dersler interactions. Verify the app at 360, 768, 1024, and 1440 CSS pixels.

## Constraints and limitations

- The current catalog contains 1,910 Google Drive books and 308 Cloudflare-hosted PDFs. Cloudflare-backed PDFs support byte ranges and are eligible for the in-app PDF.js reader.
- A sampled Google Drive download URL returned HTTP 403 when checked without browser credentials. Google Drive resources do not currently have a verified, same-origin storage path. Do not promise in-app offline availability or a fast PDF.js first-page render for a Drive item unless its actual browser-accessible response is verified. Keep its existing online preview/download actions and state the limitation accurately.
- Browser storage is device- and browser-specific, quota-limited, and may be evicted. Report quota and write failures; do not imply that saving in one browser makes an item available in another.
- The existing video store saves supported video files one at a time in IndexedDB. Retain its safety checks and quota handling.
- The last reader performance fix increases PDF.js range chunks to 1 MiB and disables automatic streaming/prefetch. A production sample showed fewer range requests; verify rendering and network behavior after UI integration without weakening progressive loading.

## Verification

- Run focused tests for per-item PDF storage, unsaved/saved reader selection, and preservation of existing reader/catalog/Dersler behavior; then run `npm test` and `npm run build`.
- In a browser, check the catalog, Dersler, favorites, search/filter/sort, playback, video offline save, PDF open, first-page appearance, vertical scrolling, contents navigation, zoom, and PDF offline save/remove.
- Check responsive layouts at 360, 768, 1024, and 1440 pixels; inspect keyboard focus, accessible names, reduced motion, Arabic RTL, and Turkish characters.
- Inspect the rendered design against the supplied video and visual brief. Report Drive access, storage-quota, and media-offline limitations plainly.
