# Low-End Catalog Performance

## Intent

Make the Kitab, Dersler, and Belajar experiences feel responsive on lower-end
phones without removing controls, content, visual treatments, or existing
flows. The user selected a targeted, low-risk pass and explicitly prohibited
deployment before approval.

## Goals

- Reduce the Kitab catalog's long main-thread tasks and slow search interactions.
- Prevent Dersler content from shifting substantially as its initial content is
  rendered.
- Re-test the three primary routes under the requested device, CPU, network,
  cache, RTL, and interaction conditions.
- Preserve the current visual design, content, media links, offline behavior,
  and navigation.
- Keep the existing vanilla JavaScript/CSS/Vite stack and introduce no
  dependency.

## Non-goals and anti-goals

- Do not deploy or publish a preview.
- Do not remove features, reduce content, change book/media data, or simplify
  visual treatments to improve metrics.
- Do not edit `public/mutaalaa-assets/dersiam.js` or `dersiam.css`; the Belajar
  runtime is a compiled asset with hash-locked tests and no source modules in
  this project.
- Do not add a worker-based search architecture or refactor Belajar's runtime
  in this targeted pass.
- Do not claim field Core Web Vitals from local lab emulation.

## Audit baseline

Measurements used a production Vite preview in isolated headless Chrome
157.0.8103.40. The matrix covered each of `/`, `/dersler.html`, and
`/mutaalaa.html` at 360x740 (DPR 3, touch) and 820x1180 (DPR 2), with CPU
slowdown 4x and 6x, Slow 4G (100 ms RTT, 4 Mbps down / 3 Mbps up) and Fast 3G
(150 ms RTT, 1.6 Mbps down / 750 Kbps up), plus cache-cleared cold and warm
reloads: 48 page loads total. Cold runs cleared HTTP cache and origin storage,
including service-worker/cache storage. A separate low-end interaction pass
checked search, saved items, reading, study mode, video startup, and RTL.

| Route | Cold median load | Cold median LCP | Cold median TBT | Worst cold CLS | Warm median load |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kitab (`/`) | 3.05 s | 1.20 s | 2.19 s | 0.001 | 0.66 s |
| Dersler (`/dersler.html`) | 2.25 s | 0.68 s | 0.29 s | 0.387 | 0.71 s |
| Belajar (`/mutaalaa.html`) | 3.34 s | 2.88 s | 0.07 s | 0.052 | 0.65 s |

Medians are across the eight cold or warm device/CPU/network combinations per
route. Belajar's worst cold LCP was 3.85 s on Fast 3G. Three warm Kitab runs
did not emit an LCP entry and will be excluded from any LCP comparison. CLS
0.387 on Dersler occurred on tablet/Fast 3G: `.lesson-collections` grew from
150 px to about 291 px after initial rendering. All 48 loads had no captured
console errors/warnings, failed requests, or HTTP error responses; none
overflowed horizontally. Arabic RTL also fit the tested 360 px viewport on all
three routes.

Lab event timing reached about 816 ms for Kitab search input, 192 ms for
Dersler controls, and 280 ms for Belajar's start interaction. These are small
emulated samples, not field INP. Dersler video playback started successfully
for over two seconds with no media error. A Kitab reader dialog opened and
recorded reading history; its external Google Drive preview and download
links were present. Dersler PDF/Telegram destinations and targets were
inspected, but the external PDF was not downloaded and Telegram destinations
were not navigated.

The production build reports `books.json` at 1.315 MB raw (134 KB gzip), a
1.272 MB raw PDF worker, and the compiled Belajar bundle at about 1.98 MB raw.
Google Fonts requests succeeded during the audit. The Kitab reader worker is
loaded on demand. Full audit measurements are preserved in session state, not
in the repository.

## Approaches

1. **Targeted Kitab/Dersler optimization (selected).** Reduce repeated
   full-catalog filter/sort work and coalesce rapid search input in Kitab;
   reserve stable space for the initially empty Dersler collection region so
   hydration does not move surrounding content. Preserve existing layout and
   interactions. Leave Belajar's compiled runtime and styles unchanged, and
   report its remaining cold Fast 3G LCP as a constraint.
2. **Broader worker and Belajar load refactor.** Move catalog work off the main
   thread and restructure the compiled Belajar load path. This could address
   more of the measured slow work but increases implementation and regression
   risk, and conflicts with the locked Belajar assets.

## Confirmed decisions and constraints

- The user selected the targeted approach.
- Keep all pages, features, content, and visual design intact; no new
  dependencies.
- Keep `public/mutaalaa-assets/dersiam.js` and `dersiam.css` byte-identical.
- Use the existing HTML/JavaScript/CSS architecture and localized interaction
  patterns.
- Do not deploy. Deployment requires separate explicit user approval.
- Any optimization must preserve search/filter result correctness, order,
  favorites, reading history, offline media, and responsive RTL behavior.

## Acceptance bar

- Kitab's low-end search interaction and cold-load TBT must improve against
  their measured baselines without a clear cold-load or LCP regression.
- Dersler' tablet/Fast 3G CLS must be at or below 0.10, the standard “good”
  CLS threshold, and the collection controls must remain fully usable.
- The unchanged Belajar route and all other tested routes must show no clear
  performance regression; report expected run-to-run noise and the remaining
  Belajar LCP limitation rather than broadening scope automatically.
- No captured console/network errors, horizontal overflow, or feature loss.

## Verification

- Add or update focused tests for the Kitab filtering/sorting and Dersler
  initial layout behavior where the existing test structure supports them.
- Run `npm test` and `npm run build`.
- Repeat the same 48-case browser matrix and the affected interaction checks;
  compare cold/warm load, LCP, TBT, CLS, event timing, memory, console/network
  issues, and viewport overflow against the baseline.
- Confirm Belajar asset hashes are unchanged. Do not deploy as part of this
  work.
