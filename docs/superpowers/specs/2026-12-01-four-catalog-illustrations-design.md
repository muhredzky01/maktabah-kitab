# Four-catalog colors and illustrations

## Intent

Make Kitab and Dersler feel as polished and colorful as Al-Qur'an and Belajar.
Use brighter green, balanced subject accents, title-aware 3D covers for books
and lessons, and a distinct hero illustration on all four catalogs.

## Goals

- Keep the four catalogs recognizably within Maktabah Kitab's Duolingo-inspired
  design system while giving each subject a fitting visual cue.
- Give each Kitab book item in grid/list views and each Dersler video card a
  light, readable 3D cover that uses real titles and existing category data.
- Add compact, subject-specific hero artwork to Kitab, Al-Qur'an, Dersler, and
  Belajar without pushing primary content below the fold on mobile.
- Use a bright shared green and balanced sage, honey, and teal accents; keep
  body text, focus states, and primary actions legible in light and dark themes.
- Keep large hero surfaces light and calm; reserve darker green for
  contrast-safe text and primary-action details rather than dark green panels.
- Preserve existing navigation, reading, video, saved-item, and filtering
  behavior.

## Non-goals

- No new catalog features, content, author claims, or category taxonomy.
- No downloaded artwork for every item, external image dependency, or
  replacement of existing catalog behavior.
- No deployment, GitHub push, or commit in this design phase.

## Approaches

1. **Reusable CSS-built covers and hero motifs (selected):** compose lightweight
   book shapes and subject motifs from existing titles and categories. This
   preserves mobile performance and consistent rendering without a large asset
   set.
2. **Individual image assets:** hand-art each book, video, and hero. This offers
   more unique art but adds payload, maintenance, and loading cost across large
   catalogs.
3. **Flat color badges only:** simplest and lightest, but it does not meet the
   requested 3D covers or give the four catalog heroes enough character.

## Approved visual direction

Direction **C — Sampul berlapis** was selected from the mobile-first browser
mockups. Use layered book forms with a subtle perspective, clear title
hierarchy, and a small semantic motif. Keep the surrounding surfaces quiet;
the cover/hero illustration is the visual focal point. Bright green remains
the shared visual identity; sage, honey, and teal distinguish subjects without
turning the page into a single-color green surface. Large hero panels stay
light, while darker green is reserved for text and contrast-safe actions.

The prior `2026-12-01-simpler-catalog-visuals-design.md` asked to remove book
artwork. This newer, explicit request supersedes that artwork-related
non-goal: reintroduce lightweight, title-aware covers and catalog hero art.
Its request to keep controls simple and preserve behavior still applies.

## Current state and likely touchpoints

- Kitab cards are created by `makeBookCard`; they currently contain metadata,
  title, and actions but no cover. The home hero already has a stats panel.
- Dersler video thumbnails are created by `createCardThumbnail`; the existing
  play interaction and keyboard activation must remain intact.
- The Al-Qur'an catalog header has title, description, and navigation actions
  but no hero illustration. Existing Quran cover styling is prior art.
- Dersler has a text-only hero in its page markup.
- Belajar is served by the standalone Mutaalaa page and its public assets; use
  its current rendered structure and the smallest safe styling seam.
- Shared visual tokens live in `src/style.css` and catalog aliases in
  `src/redesign.css`. Extend semantic tokens rather than scattering raw colors.

## Mobile-first constraints

- Design and verify at 360, 390, and 430 px before tablet/desktop widths.
- Keep all titles and existing actions visible and usable; do not crop content
  in covers or rely on hover for meaning.
- Use CSS shapes and transform/opacity-only feedback; avoid large images,
  blur/backdrop filters, and continuous decorative animation.
- Respect reduced motion, visible keyboard focus, 44 px touch targets, and
  contrast in both themes. No horizontal overflow.

## Acceptance criteria

1. Kitab grid/list items and lesson-video cards show a readable,
   subject-relevant cover with the real title; the video play affordance
   remains obvious and works by pointer and keyboard.
2. Each of the four catalog entry pages shows a distinct but related hero
   illustration. Mobile layouts keep the title, relevant actions, and content
   comfortably accessible.
3. The bright green identity is shared; subject accents are balanced rather
   than all-green. Text and CTAs pass contrast checks in light and dark themes.
4. No catalog navigation, filters, reading actions, video playback, or saved
   state regress.
5. At 360, 390, 430, 768, and 1280 px there is no horizontal overflow.
6. Focused tests, the full existing test suite, and the production build pass;
   browser checks report no new application-console errors.

## Concept map

`Catalog item (real title + existing subject metadata)`
→ `shared lightweight cover renderer`
→ `Kitab card / Dersler video card`

`Catalog identity (shared bright green + semantic accents)`
→ `four subject-specific hero illustrations`
→ `mobile-first responsive layout`

## Builder decisions

Choose exact semantic accent tokens and subject-to-motif mapping from existing
catalog data. For Belajar, locate the narrowest supported styling seam before
changing the standalone public bundle. Do not invent item metadata or add
large per-item assets.
