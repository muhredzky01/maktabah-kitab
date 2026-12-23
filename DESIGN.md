# Design system — Maktabah Kitab (Bright Duolingo Modern)

## Direction

Maktabah Kitab pairs tactile Duolingo-style controls with a calm, reader-first palette shared with the Al-Qur'an catalog and Belajar. Page backgrounds and content surfaces stay solid and quiet; forest green carries primary navigation and actions, with brass reserved for small emphasis. Designed for readers across Bahasa Indonesia, Arabic, Turkish, and English.

## Tokens (Single Source of Truth)

`src/style.css` owns the shared semantic tokens. `src/redesign.css` maps catalog-specific aliases to those tokens instead of defining a second palette.

```css
:root {
  --paper: #EEF4E8;
  --paper-deep: #DCEAD2;
  --surface: #FFFFFF;
  --ink: #1F3324;
  --muted: #4F6A55;
  --green: #2F7A40;
  --green-deep: #1F5E32;
  --green-soft: #DCEAD2;
  --brass: #C9982B;
  --brass-light: #FFD75E;
  --line: #D6E5CC;
  --edge: #CFE0C4;

  --mk-primary: #22643A;
  --mk-primary-bright: var(--green);
  --mk-primary-lip: #174B2B;
  --mk-primary-soft: var(--green-soft);
  --mk-accent-green: #79C980;
  --mk-accent-sage: #A8C98F;
  --mk-accent-honey: #E7BE62;
  --mk-accent-teal: #87C4B7;
  --mk-secondary: var(--green-deep);
  --mk-secondary-container: var(--brass-light);
  --mk-secondary-soft: var(--paper-deep);
  --mk-sky: var(--green);
  --mk-fox: var(--mk-primary);
  --mk-grape: var(--mk-primary);
}

[data-theme="dark"] {
  --paper: #0F1A13;
  --surface: #17261C;
  --ink: #E8F1E6;
  --muted: #A9C0AB;
  --green: #6CC47C;
  --green-soft: rgba(108, 196, 124, .16);
  --line: #2A4232;
  --edge: #0A120D;
  --mk-primary-bright: var(--green);
  --mk-primary-soft: var(--green-soft);
  --mk-accent-green: #79C980;
  --mk-accent-sage: #A8C98F;
  --mk-accent-honey: #E7BE62;
  --mk-accent-teal: #87C4B7;
}
```

The Kitab, Al-Qur'an, Dersler, and Mütalaa heroes use the supplied Stitch artwork in a framed 16:10 composition. The Kitab catalog omits secondary hero calls to action and statistics and opens in the reference's vertical list view. Reusable CSS-built covers use a stable, ID-derived emerald, ocean, terracotta, indigo, amber, or teal palette with a spine, gilt frame, emblem, title, and subject tag. Mütalaa uses matching portrait covers for its six study books. Kitab and Dersler cards retain their existing reading and playback controls. Legacy blue, orange, and purple aliases remain distinct and contrast-safe.

## Type and typography

- **Bricolage Grotesque** carries display headings and major titles.
- **Fredoka** carries interface copy, buttons, chips, and labels.
- **DM Mono** handles counts, surah numbers, and tabular figures.
- **Amiri** supports authentic Arabic script, Quran verses, and calligraphy.
- System fallbacks remain in place for robust offline rendering.

## 3D Push-Button Physics (`.btn`)

All primary interactive controls share the `.btn` base:
- Resting on a 4px (or 5px) tactile bottom lip.
- Lifting -2px on hover with an increased lip shadow.
- Depressing +3px into the lip on active/click (120ms spring).
- High-contrast visible focus outline (3px solid `--focus`).
- Respects `prefers-reduced-motion: reduce`.

## Product Boundaries

- Preserve all verified sources, catalogs, Tanzil text, translations, and Mutaalaa records without invented data, fake streaks, XP, or ratings.
- The four-language site selector controls interface language (ID, TR, EN, AR).
- All touch targets strictly maintain at least 44×44px.
