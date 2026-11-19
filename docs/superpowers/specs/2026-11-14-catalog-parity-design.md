# Maktabah Kitab Catalog Parity

## Intent

Bring Katalog Kitab, Katalog Dersler, and Katalog Belajar closer to one coherent site. The current Belajar experience is the visual reference; its existing layout and learning flows must remain intact. Users should be able to move among all three catalogs without losing access to their distinct content and tools.

## Goals

- Document the current feature and visual differences before changing the site.
- Align the Kitab and Dersler design system with Belajar's green, cream, and yellow palette, rounded raised controls, typography character, and light/dark theme availability without replacing their page structures.
- Make navigation among Kitab, Dersler, and Belajar direct and consistent.
- Aim for near-parity in shared discovery, saved-item/progress access, and cross-catalog actions, using a lightweight integration layer where Belajar's compiled runtime cannot be changed safely.
- Preserve existing content, data, URLs, and page-specific workflows.
- Use the existing vanilla JavaScript/CSS/Vite setup; add no framework or dependency.

## Non-goals and anti-goals

- Do not rewrite or reformat Belajar's compiled JavaScript or stylesheet.
- Do not alter Belajar's current study/read/exam behavior or invent quiz content, answers, ratings, or metadata.
- Do not replace any catalog, combine their datasets, or change book/video content.
- Do not claim complete feature parity where the available code cannot support it safely.

## Audit baseline

| Area | Katalog Kitab | Katalog Dersler | Katalog Belajar |
| --- | --- | --- | --- |
| Navigation | Shared Maktabah header; links to Dersler and Belajar; language selector | Same shared header and language selector | Separate app header; a bridge currently adds one Maktabah return link |
| Discovery | Search; 12 subject quick filters; sort; grid/list; favorites; pagination (48 per page) | Search; category and quick filters; Mektubat cilt/title/number filters; pagination for course and PDF entries | Six study-book entries; question search and chapter navigation; no shared catalog toolbar |
| Reading and study | Original PDF reader; verified outlines when available; eligible PDFs can be saved offline | Video and PDF dialogs; play/download/save supported media offline | Study, read, and exam modes; answer controls; local study progress |
| Media and progress | Local favorites; reader state is not a cross-catalog account | Video playback, continue-watching history, offline video/PDF lists | Local study progress; no common Maktabah favorites or offline-media view |
| Empty/loading and localization | Catalog status states; interface in Indonesian, Turkish, English, and Arabic; RTL support | Search/filter states; same four interface languages; RTL support | Separate runtime, theme, and typography; common Maktabah controls are not integrated |
| Visual system | `src/style.css`, Nunito/Noto Naskh Arabic, library-green editorial catalog, shared cards and controls | Same stylesheet and navigation as Kitab, with page-specific lesson controls | Independent CSS, Plus Jakarta Sans/Amiri/Scheherazade New/Baloo 2, green/cream/yellow palette, raised controls, light/dark themes |

### Main inconsistencies

- Kitab and Dersler share a header, tokens, and stylesheet; Belajar has an isolated runtime and different header/navigation.
- Maktabah's current catalog styling uses tighter/editorial controls, while Belajar uses larger rounded controls and lower-edge depth.
- Typography and theme handling differ; Belajar supports a dark theme, while the other two pages use the shared light theme.
- Catalog-specific controls (filters, sorting, view mode, favorites, pagination) and learning-specific controls (study/read/exam, answers, local progress) are not shared across pages.
- Belajar's shell contains only its mount point and the return-link bridge; its app logic is not maintained as source modules in this project.

## Near-parity definition

- Every catalog should provide a clear path to the other catalogs and make their own search/discovery controls easy to find.
- Light/dark appearance must remain available across all three catalogs; Kitab and Dersler share a device-local preference, while Belajar retains its existing theme control.
- Shared saved-item and resume/progress affordances should be available wherever the underlying item type supports them, using browser-local storage only.
- Keep each domain's native action where it belongs: PDF reading in Kitab, video playback in Dersler, and study/read/exam modes in Belajar. Do not invent equivalent content for another domain.
- The target includes the three main pages (`/index.html`, `/dersler.html`, `/mutaalaa.html`) and their existing reader/dialog flows. Existing additional routes such as Mutaalaa must remain functional.
- Near-parity is the practical ceiling while the Belajar source is unavailable. Any unsupported item must be called out in the final report rather than silently omitted.

## Approaches

1. **Incremental shared design and a lightweight parity layer (selected).** Keep each page's existing structure and domain behavior. Align Kitab/Dersler styling with Belajar's design tokens, expand the existing Belajar bridge with safe shared discovery/navigation affordances, and add relevant common affordances to Kitab/Dersler. Leave the Belajar compiled bundle untouched. This is the lowest-risk way to approach near-parity in this workspace.
2. **Port Belajar into shared modules.** This would allow deeper feature and state sharing but would require source modules and substantial regression testing; the project only contains compiled assets.
3. **Keep the catalogs visually and functionally separate.** This would minimize changes but would not meet the request for a unified site.

## Confirmed decisions and constraints

- The user selected incremental integration and clarified that the goal is for features to be "almost equal" across the catalogs, not merely to add navigation.
- Belajar's current visual identity and layout are the reference and must not be changed.
- The only Belajar app files available here are `public/mutaalaa-assets/dersiam.js` and `dersiam.css`; no original source modules or source maps are present. `test/mutaalaa-page.test.js` currently asserts their exact SHA-256 hashes.
- Keep those two files byte-identical. Use `maktabah-link.js` as an additive integration layer; preserve the existing return link and avoid depending on unstable internal bundle state.
- On Kitab and Dersler, use the existing shared stylesheet and translated navigation patterns. Add relevant shared affordances without altering source data or fabricating learning material.
- Add the light/dark theme control to Kitab and Dersler using one local preference. Do not change or attempt to synchronize Belajar's internal theme state.
- Prioritize shared capabilities that can be delivered safely outside the bundle: direct navigation, search handoff between catalogs, local saved-item access, resume/progress handoff where available, and consistent page-level feedback.
- Keep new saved/progress data in the current browser/device; do not add accounts, server persistence, or cross-device synchronization.
- Learning modes, answers, and Belajar-local state remain native to Belajar unless a safe, verifiable integration seam is found. Do not copy their behavior by inventing content; document any remaining gap.
- The user accepts that exact feature-by-feature parity is not guaranteed, but expects the implementation to maximize safe, useful parity rather than stop at navigation.
- Apply the scope to all three main routes and preserve existing reader/dialog flows and additional routes such as Mutaalaa.
- The final report must state this limitation plainly and provide the audit table, changes by catalog, decisions still needed, and post-deploy checks.

## Verification

- Keep the Belajar bundle/style hash test passing and test the bridge's idempotent shared controls and search handoff.
- Run existing targeted Kitab, Dersler, and Mutaalaa navigation/page tests, then the production build.
- Check direct route links, keyboard/accessibility labels, responsive layouts, and that page-specific content and controls remain intact.
- Do not claim visual or functional checks on the live deployment unless they are actually performed.
