# Katalog Al-Qur'an Interaction Consistency — Design

## Intent

Make the Al-Qur'an catalog and tafsir reader feel native to the Maktabah
catalog system: consistent button structure, visual states, motion, feedback
sounds, and an always-available return to the Quran catalog.

## Goals and non-goals

- Align Quran actions and controls with the existing shared green primary and
  outlined secondary button patterns, including hover, press, focus, and
  reduced-motion behavior.
- Modernize the controls marked in the supplied screenshots: tafsir PDF
  selectors and page controls, Quran search and filter controls, and surah
  reader actions and reading settings. Preserve the existing hierarchy between
  primary actions, selected filters, and secondary actions.
- Add one shared, subtle click/hover/navigation sound system to Katalog Kitab,
  Al-Qur'an, Dersler, and Belajar. It is enabled by default and has a global
  mute control; the preference is shared across those pages.
- Show a prominent "Kembali ke Katalog Al-Qur'an" link at the top of both PDF
  and text tafsir views.
- Do not redesign catalog cards, change Quran/tafsir data or PDFs, modify
  unrelated study/audio playback, add dependencies, or deploy.

## Approaches

1. **One shared interaction system — selected by the user.** Extend the common
   interaction path and reuse existing Maktabah button patterns; add the
   Belajar integration through its existing additive bridge. This avoids
   divergent implementations across catalogs.
2. **Per-catalog effects — not selected.** Separate handlers and styles would
   duplicate behavior and make the requested consistency harder to maintain.

## Decisions and constraints

- **User decisions:** interaction sounds apply across all four catalogs; they
  start enabled; one global mute control is available; implement behavior
  through a shared system. The user also requested a visual refresh for the
  controls marked by red arrows in the supplied Quran and tafsir screenshots.
- **Existing behavior:** the main catalog and Dersler already share a green
  raised button treatment and click ripple, but there is no UI sound system.
  Quran buttons currently use differing states. The tafsir PDF branch returns
  before rendering its existing back link.
- **Builder call:** synthesize short, quiet interaction sounds locally; do not
  add remote audio or dependencies. Keep the existing Mutaalaa compiled
  JavaScript and CSS unchanged; integrate through the verified HTML/bridge
  seam. The mute control affects interface sounds only, not lesson media or
  study audio.
- Preserve semantic links/buttons, translated accessible labels, visible
  keyboard focus, 44px minimum touch targets, and reduced-motion behavior.
- Keep native select semantics and keyboard behavior while styling the
  controls to match the button system; do not make every action look primary.

## Verification

- Add focused tests for the shared sound/mute behavior and the Quran tafsir
  return link in PDF mode.
- Verify selected and unselected filters, selector controls, reader settings,
  and pagination/zoom buttons retain clear states and usable touch targets.
- Preserve Mutaalaa bundle/style integrity checks and verify the additive
  bridge does not duplicate controls.
- Run focused tests, the full `npm test`, and `npm run build`; inspect the
  rendered catalogs and tafsir reader at desktop and mobile widths.
