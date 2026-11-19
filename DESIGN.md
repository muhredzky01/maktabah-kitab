# Design system

## Direction

Operate mode for the catalog and Dersler; Read mode for the PDF reader. Bound kitab covers become bright, tactile entry points into a focused study library. The interface borrows the supplied lesson video's friendly green, blue, and yellow energy without Duolingo assets or invented game mechanics such as XP, streaks, or ratings.

## Tokens

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#EEF4E8` | `#0F1A13` |
| Surface | `#FFFFFF` | `#17261C` |
| Ink | `#1F3324` | `#E8F1E6` |
| Secondary text | `#4F6A55` | `#A9C0AB` |
| Library green | `#2F7A40` | `#6CC47C` |
| Sun yellow | `#FFD75E` | `#F5C842` |
| Soft green | `#DCEAD2` | `rgba(108, 196, 124, .16)` |
| Divider | `#D6E5CC` | `#2A4232` |
| Focus | `#155EEF` | `#A7D4FF` |

## Type and layout

- Plus Jakarta Sans carries interface copy; Baloo 2 is reserved for display headings, and Amiri supports Arabic titles and cover details, with system fallbacks.
- Keep the introduction, search, subject chips, and results in a single catalog flow. Use a three-column book grid on wide screens, two columns on tablets and phones, and the existing compact subject list when a field is selected.
- Use bright, source-title-based cover patterns with rounded corners. Do not invent book authors, ratings, or jacket claims.
- Use rounded controls and cards with restrained lower-edge shadows to make primary actions feel tactile. Green marks reading and saving; blue distinguishes course links; yellow is a small interaction accent.
- Keep the reader visually quieter than the catalog: clear PDF controls, a continuous page column, an optional contents rail, and light canvas around the original document.
- Arabic uses right-to-left interface direction; mixed-script titles retain automatic text direction. Keep keyboard focus visible, touch targets at least 44px, and reduced-motion behavior.
- Kitab and Dersler share the `maktabah-theme-v1` device-local light/dark preference. Belajar retains its existing theme control and storage.

## Product boundaries

- The four-language site selector controls interface language, not book language.
- Show an in-app contents list only when verified outline metadata exists. The original PDF remains the reading source.
- Offline saving is explicit and per item. Only validated Cloudflare-backed PDFs and supported videos are eligible; Drive links remain online-only.
- Preserve existing search, filters, sorting, favorites, playback, downloads, reader controls, and source metadata during visual changes.
