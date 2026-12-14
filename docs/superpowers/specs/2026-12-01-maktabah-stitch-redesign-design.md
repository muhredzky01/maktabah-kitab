# Maktabah Kitab Stitch redesign

## Intent

Bring the four Maktabah Kitab experiences closer to the supplied Stitch designs: the main kitab catalog, Al-Qur'an, Dersler, and Mutaalaa. The site should feel like one bright, tactile Duolingo-inspired library, while remaining quick and comfortable for readers on mobile devices.

## Goals

- Apply the supplied design system consistently to navigation, typography, color, buttons, cards, and responsive layouts across all four experiences.
- Preserve each experience's existing catalog, reading, PDF, video, saved-item, language, and theme behaviors.
- Make book-cover illustrations feel like recognizable, dimensional books rather than flat generic tiles, with color and visual motifs derived from known book titles and subjects.
- Keep interactions responsive on lower-powered phones and accessible by touch, keyboard, and reduced-motion settings.

## Non-goals

- Replacing application pages with the static HTML mockups.
- Changing catalog content, book sources, Quran text, translations, or lesson/video data.
- Inventing book authors, religious text, ratings, progress, or other unsupported metadata.
- Reworking backend, storage, or deployment configuration.

## Constraints

- The visual source is the attached `stitch_duolingo_modern_maktabah_webapp.zip`. Its `maktabah_kitab_design_system.md` defines the tokens, while `katalog_kitab_desktop/code.html`, `al_qur_an_desktop/code.html`, `lessons_dersler_desktop/code.html`, and `study_mutaalaa_desktop/code.html` are the four desktop visual references. They are guidance, not the live application.
- The corresponding project-level direction is recorded in `DESIGN.md`.
- The project already has a design system, shared cover-art generation, and distinct implementations for the main catalog, Quran, Dersler, and the prebuilt Mutaalaa page. Extend these rather than introducing a duplicate application structure.
- The working tree contains many existing user changes, including an untracked cover-art module. Preserve and integrate them; do not overwrite or clean them up.
- Retain the project's existing themes, translations, routes, data, and behavior unless a visual change requires a narrowly-scoped adjustment.

## Approaches

1. **Shared design-system implementation — selected.** Use the current design tokens and page implementations to align the four experiences, then improve their existing cover illustrations. This matches the request while keeping each catalog's behavior and limiting regression risk.
2. **Replace page markup with the ZIP HTML.** This may look closer to a static reference quickly, but duplicates or disconnects live routing, data, and interactions; rejected.
3. **Only improve cover illustrations.** Lowest risk, but leaves the requested cross-catalog structure and interaction consistency incomplete; rejected.

## Design decisions

- Treat the ZIP's Bright Duolingo Modern system as the visual source: crisp green-led surfaces, subject-specific accent colors, rounded controls, and restrained tactile button depth.
- Keep navigation and interaction patterns recognizable across the four pages, adapting their layout to each page's content rather than forcing identical content structures.
- Keep book-art generation local, lightweight, deterministic, and based on known title/subject data. Use perspective, spine, page edges, and restrained highlights to give covers depth; avoid unsupported decorative writing.
- Keep motion short and input-driven. Prefer transform/opacity feedback, honor reduced-motion preferences, and avoid adding image or animation dependencies.

## Verification

- Run the existing tests and production build.
- Inspect the four experiences on mobile and desktop, including the requested 360px, 390px, 768px, and 1280px widths and light/dark themes.
- Exercise the key catalog navigation, search/filter, saved-item, Quran reading, PDF opening, and video interactions; inspect browser errors and responsive overflow.

## Left to the builder

Inspect the complete mockup details and current implementations before editing. Make the smallest changes that bring the live pages into alignment, add focused regression coverage for newly changed behavior, and report any visual or functional gap that cannot be verified locally.
