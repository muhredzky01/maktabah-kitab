# Simpler Catalog Visuals

## Intent
Bring the Kitab and Dersler catalogs closer to the Al-Qur’an catalog’s clean green-and-white visual language. Remove decorative 3D book artwork from Kitab, Dersler, and Belajar, and make controls simpler and consistent on desktop and mobile.

## Goals and non-goals
- Keep catalog content, navigation, reading/video actions, and saved-state behavior intact.
- Keep the Al-Qur’an catalog as the visual reference; simplify controls across all four catalogs.
- Keep each catalog’s useful labels and information hierarchy.
- Do not redesign catalog features or replace removed artwork with new illustrations.

## Approaches
- **CSS/markup cleanup (chosen):** remove decorative artwork at its render/injection points and simplify existing controls in place. This preserves current behavior with the smallest change.
- **Shared component refactor:** unify all catalog markup and controls behind new shared components. More structural change than this visual task needs.
- **Replace art with flat motifs:** retains decoration but conflicts with the requested clean, simple result.

## Constraints and implementation calls
Preserve keyboard focus, accessible names, touch targets, responsive layouts, dark mode, and reduced-motion behavior. Remove Kitab’s book artwork from its hero and cards, Dersler’s hero/collection artwork, and Belajar’s injected book covers without leaving decorative placeholders. Keep the existing app stack and avoid dependencies.

## Verification
Run focused tests and the full test suite/build; inspect the four catalogs at mobile and desktop widths for visual consistency, working controls, and overflow.
