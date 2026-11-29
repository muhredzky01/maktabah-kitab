# Design system — Maktabah Kitab (Bright Duolingo Modern)

## Direction

Maktabah Kitab — Bright Duolingo Modern pairs Duolingo's iconic Feather Green and tactile 3D push-button physics with a brighter, multi-color scholarly palette and a simpler, reader-first web structure. Designed for readers across Bahasa Indonesia, Arabic, Turkish, and English, every card, filter pill, and button feels crisp, joyful, and effortless to scan.

## Tokens (Single Source of Truth)

```css
:root {
  /* warna */
  --bg: #F7FBF4;            /* latar halaman */
  --surface: #FFFFFF;
  --ink: #1F3324;
  --ink-2: #4F6A55;
  --line: #D6E5CC;
  --green: #15803D;         /* utama */
  --green-lime: #58CC02;    /* tombol aksi utama di hero */
  --green-edge: #14532D;    /* "lip" 3D tombol hijau */
  --blue: #0284C7;  --blue-edge: #075985;
  --orange: #EA580C; --orange-edge: #9A3412;
  --purple: #7C3AED; --purple-edge: #5B21B6;
  --gold: #FACC15;  --gold-edge: #CA8A04;   /* pil bintang, tombol "Ayat Tersimpan" */
  --green-soft: #DCFCE7; --blue-soft: #E0F2FE; --orange-soft: #FFEDD5; --purple-soft: #EDE9FE;
  --focus: #155EEF;

  /* bentuk */
  --r-md: 16px; --r-lg: 20px; --r-xl: 24px; --r-pill: 999px;

  /* tombol 3D */
  --btn-border: 2px;
  --btn-lip: 4px;           /* 5px untuk tombol besar */
  --btn-ease: cubic-bezier(.34, 1.56, .64, 1);
  --btn-dur: 120ms;
  --card-lift-dur: 180ms;

  /* tata letak */
  --page-gutter: 20px;
  --wrap-desktop: 72rem;    /* max-w-6xl */
  --wrap-mobile: 28rem;     /* max-w-md */
}

[data-theme="dark"] {
  --bg: #0F1A13;
  --surface: #17261C;
  --ink: #E8F1E6;
  --ink-2: #A9C0AB;
  --line: #2A4232;
  --green: #6CC47C;
  --focus: #A7D4FF;
}
```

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
