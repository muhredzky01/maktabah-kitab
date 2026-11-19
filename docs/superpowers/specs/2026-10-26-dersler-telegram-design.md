# Maktabah Kitab Dersler — Design

## Intent

Add a dedicated Dersler page to the existing Maktabah Kitab site so learners can find the Telegram collections named by the user, while keeping the existing kitab catalog and PDF reader intact.

## Goals

- Show all 21 unique user-supplied Telegram invite links, grouped by the supplied lesson/collection names.
- Make titles and categories searchable, and make the external destination clear before a user leaves the site.
- Present only information supplied or verifiable from the invitation: title, category, Telegram as the provider, and the invite URL.
- State that Telegram collection contents are not verified or played on this site.
- Keep the page responsive and accessible, and retain the existing site's visual identity.

## Non-goals

- Embedding or editing video/audio, scraping Telegram groups, or claiming a link's content is playable.
- Creating lesson descriptions, instructors, schedules, ratings, popularity figures, or other unsupported metadata.
- Adding accounts, a backend, new runtime dependencies, catalog administration, or changes to existing PDFs.

## Approaches

1. Add a small Dersler section to the catalog page. Fast, but mixes books and external learning collections.
2. Add a separate, searchable Dersler page (selected). Keeps discovery clear and lets the catalog remain focused.
3. Embed video playback. The supplied URLs are Telegram invite links rather than direct media URLs, so this needs a different source and is not suitable now.

## Approved design and implementation decisions

- The app remains the existing Vite/vanilla-JavaScript site. `/dersler.html` is a static multi-page entry, linked from the catalog navigation and linking back to the catalog.
- Resource titles/categories are kept as supplied. `Telhis` appears once because its invite was repeated.
- Each record is labeled as a Telegram invite collection with unverified contents. The page uses a generic source note instead of fabricated lesson descriptions.
- Search and category filtering are client-side. Outbound actions are links, not embedded frames, and accept only HTTPS `t.me/+…` invitation URLs.
- Existing library green `#1d4438`, deep green `#16372e`, paper `#f4f5ef`, surface `#fffefa`, brass `#b58d43`, and ink `#1d2925` remain the system. DM Sans is used for interface controls; Noto Naskh Arabic remains available for Arabic script with system fallbacks.
- The page layout is a clear heading and access note, labeled search/category controls, then lesson groups with title, source state, and “Buka di Telegram” action. It avoids generic video thumbnails and player controls.
- Keyboard navigation, visible focus, reduced motion, mixed-script rendering, and 320px mobile layout remain required.

## Content and acceptance

- The data contains 21 unique IDs and invite URLs; 14 are in “Uzdem — Ortak Dahili Dersler,” with the remaining seven as individual collections.
- Search matches normalized titles and categories. Category selection can narrow search results; empty results provide a reset path.
- Only validated HTTPS Telegram invite links are rendered as outbound actions, with `target="_blank"` and `rel="noopener noreferrer"`.
- No media is embedded and no claim is made that the collection's content has been checked.
- The existing catalog/reader tests remain green, both HTML pages are in the production build, and the new page is checked at desktop and 320px widths with keyboard navigation.

## Limitations

Telegram invite links can be private, expired, or require membership. A valid invite URL does not prove that a video or other specific content is present. This site does not inspect group contents.
