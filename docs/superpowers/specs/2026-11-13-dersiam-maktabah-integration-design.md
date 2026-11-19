# Dersiam Study Portal in Maktabah Kitab

## Intent

Add the user's authorized Dersiam study portal to the existing Maktabah Kitab website while preserving the original study experience and every current Maktabah feature. The user states they hold the rights and authorized retrieving the deployed site data.

## Goals

- Copy the currently deployed Dersiam HTML shell, JavaScript bundle, and stylesheet into Maktabah Kitab.
- Serve the copied portal at `/mutaalaa.html`, with its existing six-book study data and behaviors intact.
- Add navigation from Maktabah's catalog and Dersler to the portal and a return path to Maktabah.
- Keep the imported bundle isolated from Maktabah's page scripts and styles so neither site's runtime interferes with the other.
- Cache the local study page and its assets through the existing offline shell mechanism.
- Use Maktabah's existing local icon for the integration page so browsers do not request the missing default favicon.

## Non-goals

- Do not replace or rewrite Maktabah's catalog, Dersler, PDF reader, catalog data, or current design.
- Do not refactor the minified Dersiam bundle into Maktabah's modules or combine its progress/favorites with Maktabah state.
- Do not automatically migrate browser progress saved on `dersiam.netlify.app`; browser same-origin rules prevent the new site from reading that storage.
- Do not create an automatic synchronization mechanism with the live Dersiam deployment. The copied deployment is a local snapshot.

## Approaches

1. **Copy the published app into an isolated local route (selected).** Keep the standalone HTML/CSS/JS runtime under a dedicated Maktabah route and add cross-navigation. This preserves the published design and behavior while avoiding collisions with the existing Vite pages.
2. **Port the study app into Maktabah's existing JavaScript modules.** This could share more app state, but published source maps are unavailable and rewriting the bundled runtime would increase regression risk and change the supplied experience.
3. **Link to or frame the hosted site.** This avoids copying code but remains dependent on the external host and does not satisfy the user's request to include its data locally.

## Confirmed decisions

- The user says they are the rights holder and authorizes collecting the published site files and data from `https://dersiam.netlify.app/`.
- Use a separate `/mutaalaa.html` route instead of overwriting Maktabah's existing entry pages.
- Preserve the imported Dersiam layout and features; only adjust asset paths and add the navigation needed to move between the two sites.
- Keep the Maktabah catalog, Dersler, and reader as they are; add links to the new route in their existing navigation.
- Retain the existing site-language behavior and study progress behavior. Progress created on the new Maktabah origin is local to that origin; existing progress on the old origin is not migrated.
- Include the copied page and its local assets in the existing offline shell cache. Google Fonts may still use the browser's fallback fonts when offline.

## Constraints and findings

- The live site is a single-page app served by an HTML shell, a roughly 1.98 MB JavaScript bundle, and a roughly 34.6 KB CSS bundle. The six-book content and study data are embedded in the bundle; the loaded page requests Google Fonts and a favicon URL, with no separate content API observed.
- The published HTML has no explicit favicon link, and `/favicon.ico` currently returns the HTML fallback rather than an icon file. The local preview reports a 404 for the implicit request, so use the existing `/icon.svg`; do not copy the fallback response.
- Published `.map` URLs return the site's HTML fallback rather than source maps. The available copy is the deployed, minified JavaScript and CSS, not the original source modules.
- The JavaScript bundle includes GSAP license notices. Preserve bundled third-party notices and the Google Fonts declarations.
- Maktabah uses Vite with `index.html` and `dersler.html` as build entries. Public static files are copied into the production output. Its service worker currently caches the catalog and Dersler shell and caches successful same-origin page navigations.

## Verification

- Run the existing test suite and production build.
- Verify `/mutaalaa.html` loads its local HTML, CSS, JS, and data without requesting the original site's app bundle.
- Verify the six book cards, study/read/exam modes, question search and chapter navigation, answer controls, and saved study progress.
- Verify links between catalog, Dersler, and the imported portal.
- Re-test existing catalog search/filter/favorites, Dersler filters/pagination/video playback, and PDF reader after adding navigation and cache entries.
- Check the new page at mobile and desktop widths, inspect console errors, and verify offline loading after the shell cache is populated.
