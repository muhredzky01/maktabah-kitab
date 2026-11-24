# Four-Catalog Unification Design

## Intent

Create one coherent Maktabah Kitab website across Kitab, Al-Qur'an, Dersler, and
Belajar/Mutaalaa while preserving the existing product behavior and media sources.
The work targets visual consistency, responsive and accessible interaction, and
complete verification before deployment.

## Goals

- Apply shared design tokens and shared interaction patterns without merging each
  catalog's domain-specific behavior.
- Preserve all existing searches, filters, sorting, saved items, PDF readers,
  Quran verses and tafsir, Dersler playback, Mektubat, and Telegram collections.
- Make navigation and state cues consistent across desktop, tablet, and phone.
- Repair real broken states, not only visual styling.
- Verify browser console, terminal, tests, build, route navigation, and responsive
  layouts.
- Deploy the completed project to the existing Vercel platform and publish the
  source commit to a repository owned by the requested GitHub account.

## Non-goals

- Recreate or replace working catalog data or PDF/media sources.
- Invent authors, ratings, schedules, reviews, or rights claims.
- Replace PDF sources with OCR or reflowed text.
- Add decorative animations or new business features unrelated to usability.
- Destructively overwrite an existing repository or remote without a verified
  safe target.

## Constraints

- Existing stack is plain JavaScript modules, CSS, HTML, and Vite.
- Keep existing four-language behavior and Arabic RTL handling.
- Keep device-local theme and saved-item behavior unchanged unless a bug requires
  a fix.
- Build and test data must remain local and secrets must stay outside Git.
- Use existing Cloudflare, Vercel Blob, Google Drive, and static data sources.
- Do not claim deployment or GitHub success until HTTP, commit, and push checks
  provide evidence.

## Approach

Use the approved **unified-incremental** approach:

1. Add shared catalog UI tokens and interaction primitives to existing shared CSS.
2. Audit each catalog against existing behavior and test seams.
3. Apply one page-level cleanup at a time, starting with Al-Qur'an and then Kitab,
   Dersler, and Mutaalaa.
4. Preserve domain-specific components and only centralize genuinely shared UI:
   header/navigation, language/theme controls, buttons, filters, search states,
   empty/loading/error states, and responsive rules.
5. Add or extend focused tests for interactions and routes changed by the work.
6. Run targeted tests, the full test suite, build, browser navigation, and
   responsive visual checks.
7. Commit and push to a verified account-owned repository before triggering
   deployment from the same source.

## Implementation boundaries

### Shared UI

- Reuse existing `src/style.css` and `src/quran/quran.css` conventions.
- Add shared semantic tokens for control height, radii, borders, states, and
  motion rather than duplicate page-specific values.
- Keep existing dark/light theme storage and RTL behavior.
- Use semantic buttons for actions and real links for navigation.

### Kitab

- Retain grid/list, subject filters, search, pagination, saved books, reader,
  language, theme, and reading history.
- Fix layout and control-state defects found in the browser audit.

### Al-Qur'an

- Retain catalog tabs, place filters, sorting, search, history, bookmarks,
  surah/juz/ayah routes, share, compare, and tafsir.
- Normalize header actions and catalog controls to shared sizing and states.
- Preserve Arabic type, ayah reading layout, and route deep links.

### Dersler

- Retain course filtering, Mektubat pagination, saved materials, continue
  watching, videos, and external Telegram resources.
- Improve state consistency and responsive toolbars without changing media APIs.

### Mutaalaa/Belajar

- Retain current learning catalog behavior and saved items.
- Apply shared navigation and page-shell behavior only where it does not break
  the existing page implementation.

## Testing decisions

Prefer existing Node test seams and browser automation:

- Preserve existing route and domain tests.
- Add focused tests only for behavior changed or broken by the cleanup.
- Use HTTP/browser checks for `/`, `/quran`, `/quran/surah/1`, `/quran/tafsir`,
  `/dersler.html`, and Mutaalaa.
- Check desktop and mobile viewport layouts and console errors.
- Run `npm test`, `npm run build`, and the existing Vite preview locally.

## Deployment and repository decisions

- The email `muhredzky01gmail.com` is not enough to establish a GitHub account
  username or write authorization.
- Before GitHub mutation, identify the exact GitHub username and confirm a target
  repository or fork is writable.
- Preserve the existing remote until the target is verified.
- Never force-push or overwrite history.
- Existing Vercel configuration may remain and be redeployed only after GitHub
  source verification.

## Acceptance

- Four catalogs share a recognizable common shell and interaction system.
- Existing routes and domain features remain functional.
- Desktop, tablet, and phone layouts have no horizontal overflow or blocked
  primary actions.
- Browser console is free of new errors and the full test suite/build pass.
- A public deployment URL returns 200 for the primary catalog routes.
- A commit exists, push status is verified, and the active remote points to the
  confirmed GitHub repository.
