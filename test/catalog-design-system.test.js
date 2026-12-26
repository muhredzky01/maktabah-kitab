import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [styles, catalogPage, catalogScript, derslerPage, redesignStyles, quranStyles, mutaalaaPage, mutaalaaStyles] = await Promise.all([
  readFile(new URL("../src/style.css", import.meta.url), "utf8"),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../src/main.js", import.meta.url), "utf8"),
  readFile(new URL("../dersler.html", import.meta.url), "utf8"),
  readFile(new URL("../src/redesign.css", import.meta.url), "utf8"),
  readFile(new URL("../src/quran/quran.css", import.meta.url), "utf8"),
  readFile(new URL("../public/mutaalaa.html", import.meta.url), "utf8"),
  readFile(new URL("../public/mutaalaa-assets/mutaalaa-redesign.css", import.meta.url), "utf8")
]);

test("shared catalog tokens match Belajar's palette and raised controls", () => {
  for (const [token, value] of [
    ["paper", "#EEF4E8"],
    ["surface", "#FFFFFF"],
    ["ink", "#1F3324"],
    ["muted", "#4F6A55"],
    ["green", "#2F7A40"],
    ["green-soft", "#DCEAD2"],
    ["brass-light", "#FFD75E"],
    ["line", "#D6E5CC"],
    ["edge", "#CFE0C4"],
    ["radius-sm", "12px"],
    ["radius-md", "16px"],
    ["radius-lg", "22px"],
    ["raised", "0 4px 0 var(--edge)"]
  ]) {
    assert.match(styles, new RegExp(`--${token}:\\s*${value.replace(/[()]/g, "\\$&")}`));
  }
  assert.match(styles, /\[data-theme="dark"\]/u);
  for (const [token, value] of [
    ["paper", "#0F1A13"],
    ["surface", "#17261C"],
    ["ink", "#E8F1E6"],
    ["muted", "#A9C0AB"],
    ["green", "#6CC47C"],
    ["green-soft", "rgba(108, 196, 124, .16)"],
    ["sun", "#F5C842"],
    ["line", "#2A4232"],
    ["edge", "#0A120D"]
  ]) {
    assert.match(styles, new RegExp(`--${token}:\\s*${value.replace(/[()]/g, "\\$&")}`));
  }
});

test("Kitab and Dersler load the Bright Duolingo Modern font stack", () => {
  for (const page of [catalogPage, derslerPage]) {
    assert.match(page, /family=Bricolage\+Grotesque/u);
    assert.match(page, /family=Fredoka/u);
    assert.match(page, /family=DM\+Mono/u);
    assert.match(page, /family=Amiri/u);
  }
  assert.match(redesignStyles, /--mk-font-body:\s*"Fredoka"/u);
  assert.match(redesignStyles, /--mk-font-display:\s*"Bricolage Grotesque"/u);
  assert.match(redesignStyles, /--mk-font-mono:\s*"DM Mono"/u);
  assert.match(redesignStyles, /--mk-font-arabic:\s*"Amiri"/u);
  assert.match(catalogScript, /id="theme-toggle"/u);
  assert.match(derslerPage, /id="theme-toggle"/u);
});

test("Kitab and Dersler use dark green accents and calm neutral hero surfaces", () => {
  const routePalette = redesignStyles.match(
    /html\.catalog-route,\s*html\.dersler-route\s*\{([\s\S]*?)\n\}/u
  )?.[1];
  assert.ok(routePalette, "expected the Kitab and Dersler palette override");
  assert.match(quranStyles, /\.quran-catalog-header\s*\{[^}]*background:\s*var\(--surface\)/su);
  assert.match(quranStyles, /\.quran-catalog-header\s*\{[^}]*border:\s*2px solid var\(--green-deep\)/su);
  assert.match(redesignStyles, /--mk-bg:\s*var\(--paper\)/u);
  assert.match(redesignStyles, /--mk-surface:\s*var\(--surface\)/u);
  assert.match(redesignStyles, /--mk-ink:\s*var\(--ink\)/u);
  assert.match(routePalette, /--mk-primary:\s*#14532D/iu);
  assert.match(routePalette, /--mk-primary-bright:\s*#15803D/iu);
  assert.match(routePalette, /--mk-primary-lip:\s*#14532D/iu);
  assert.match(routePalette, /--mk-primary-soft:\s*#F5F5F4/iu);
  assert.match(routePalette, /--mk-sky:\s*#14532D/iu);
  assert.match(routePalette, /--mk-fox:\s*#14532D/iu);
  assert.match(routePalette, /--mk-grape:\s*#14532D/iu);
  assert.match(routePalette, /--mk-accent-honey:\s*#FACC15/iu);

  const bodyRule = redesignStyles.match(/(?:^|\n)body\s*\{[^}]*\}/u)?.[0] ?? "";
  assert.match(bodyRule, /background-color:\s*var\(--paper\)/u);
  assert.match(bodyRule, /background-image:\s*none/u);
  for (const selector of [".hero", ".hero-panel", ".quran-entry-card", ".dersler-hero"]) {
    const rule = redesignStyles.match(new RegExp(`${selector.replace(".", "\\.")}\\s*\\{[^}]*\\}`, "su"))?.[0] ?? "";
    assert.ok(rule, `${selector} should have an explicit shared surface`);
    assert.doesNotMatch(rule, /linear-gradient|radial-gradient/u, `${selector} should use a calm solid color`);
  }
  assert.match(redesignStyles, /\.hero-panel\s*\{[^}]*background:\s*var\(--mk-surface\)/su);
  assert.match(redesignStyles, /\.quran-entry-card\s*\{[^}]*background:\s*var\(--mk-surface\)/su);
  assert.match(redesignStyles, /html\.catalog-route \.hero,\s*html\.dersler-route \.dersler-hero\s*\{[^}]*background:\s*var\(--mk-surface\)/su);
  assert.match(redesignStyles, /\.hero h1\s*\{[^}]*color:\s*var\(--mk-ink\)/su);
  assert.match(redesignStyles, /\.dersler-hero h1\s*\{[^}]*color:\s*var\(--mk-ink\)/su);
  assert.match(mutaalaaStyles, /hero-mutaalaa-stitch\.png/u);
  assert.match(mutaalaaStyles, /--mk-primary-bright:\s*#79C980/iu);
  assert.match(redesignStyles, /\.hero-stat--green,\s*\.hero-stat--sky,\s*\.hero-stat--fox\s*\{[^}]*border-color:\s*var\(--mk-line\)/su);
  assert.match(redesignStyles, /\.hero-stat--green strong,\s*\.hero-stat--sky strong,\s*\.hero-stat--fox strong\s*\{[^}]*color:\s*var\(--mk-primary\)/su);
  assert.match(redesignStyles, /html\[data-theme="dark"\]\s*\.hero \.hero-actions \.hero-link:not\(\.hero-link-secondary\)\s*\{[^}]*background:\s*var\(--mk-primary-bright\)[^}]*color:\s*var\(--mk-on-primary-bright\)/su);
});

test("catalog opens in the reference list view and preserves the grid toggle", () => {
  assert.match(catalogScript, /let currentView = "list"/u);
  assert.match(catalogScript, /const listMode = Boolean\(selectedSubjectId\) \|\| currentView === "list"/u);
  assert.match(catalogScript, /data-view="list"[^>]*aria-pressed="true"/u);
  assert.match(catalogScript, /data-view="grid"[^>]*aria-pressed="false"/u);
  const viewHandlerStart = catalogScript.indexOf('document.querySelectorAll(".view-button")');
  const viewHandlerEnd = catalogScript.indexOf('\ndocument.addEventListener("keydown"', viewHandlerStart);
  const viewHandler = catalogScript.slice(viewHandlerStart, viewHandlerEnd);
  assert.ok(viewHandlerStart >= 0 && viewHandlerEnd > viewHandlerStart, "expected a working catalog view switch");
  assert.match(viewHandler, /currentView = button\.dataset\.view/u);
  assert.match(viewHandler, /render\(\)/u);

  assert.match(redesignStyles, /--kitab-cover-thumbnail-width:\s*clamp\(72px,\s*8vw,\s*96px\)/u);
  assert.match(redesignStyles, /\.catalog-book-cover\s*\{[^}]*width:\s*var\(--kitab-cover-thumbnail-width\)/su);
  assert.match(redesignStyles, /\.subject-book-cover\s*\{[^}]*width:\s*var\(--kitab-cover-thumbnail-width\)[^}]*aspect-ratio:\s*2\s*\/\s*3/su);
  assert.match(redesignStyles, /\.drive-video-course-cover\s*\{[^}]*width:\s*var\(--kitab-cover-thumbnail-width\)[^}]*aspect-ratio:\s*2\s*\/\s*3/su);
});

test("entry pages expose the same destinations in shared navigation", () => {
  const destinations = ["/index.html#katalog", "/quran", "/dersler.html", "/mutaalaa.html"];
  const pages = [
    ["Katalog", catalogScript, "main-nav"],
    ["Dersler", derslerPage, "main-nav"],
    ["Mutaalaa", mutaalaaPage, "mk-mobile-nav"]
  ];

  for (const [name, markup, navClass] of pages) {
    const navigation = markup.match(
      new RegExp(`<nav\\b[^>]*class="[^"]*\\b${navClass}\\b[^"]*"[^>]*>[\\s\\S]*?<\\/nav>`, "u")
    )?.[0];
    assert.ok(navigation, `${name} should expose ${navClass}`);
    const links = [...navigation.matchAll(/<a\b[^>]*href="([^"]+)"/gu)].map(([, href]) => href);
    for (const destination of destinations) {
      assert.ok(links.includes(destination), `${name} navigation should link to ${destination}`);
    }
  }
});

test("shared tactile controls retain focus and reduced-motion behavior", () => {
  assert.match(mutaalaaStyles, /--mk-ink:\s*#1F3324/u);
  assert.match(mutaalaaStyles, /--mk-ink-soft:\s*#4F6A55/u);
  assert.match(mutaalaaStyles, /--mk-line:\s*#D6E5CC/u);
  assert.match(mutaalaaStyles, /--mk-focus:\s*#155EEF/u);
  assert.match(redesignStyles, /\.main-nav a\s*\{[^}]*min-height:\s*44px/su);
  assert.match(redesignStyles, /\.locale-selector select\s*\{[^}]*min-height:\s*44px/su);
  assert.match(redesignStyles, /\.theme-toggle\s*\{[^}]*min-height:\s*44px/su);
  assert.match(redesignStyles, /\.saved-toggle\s*\{[^}]*min-height:\s*44px/su);
  assert.match(redesignStyles, /\.mobile-nav-link\s*\{[^}]*min-height:\s*56px/su);
  assert.match(mutaalaaStyles, /\.neu-button,\s*\.neu-input,\s*\.neu-select\s*\{[^}]*min-height:\s*44px/su);
  assert.match(mutaalaaStyles, /\.mk-mobile-nav a\s*\{[^}]*min-height:\s*56px/su);
  assert.match(redesignStyles, /\.btn:focus-visible\s*\{[^}]*outline:\s*3px/u);
  assert.match(mutaalaaStyles, /:focus-visible\s*\{[^}]*outline:\s*3px/u);
  assert.match(redesignStyles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transition-duration:\s*\.01ms !important/u);
  assert.match(mutaalaaStyles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transition:\s*none !important/u);
});

test("shared catalog buttons and Mutaalaa controls preserve their tactile styles", () => {
  assert.match(redesignStyles, /\.btn\s*\{[^}]*box-shadow:\s*none/su);
  assert.doesNotMatch(redesignStyles, /\.btn\s*\{[^}]*box-shadow:\s*0\s+\d+px/u);
  assert.match(redesignStyles, /button:hover:not\(:active\),\s*\.btn:hover:not\(:active\)\s*\{[^}]*transform:\s*none/su);
  assert.match(redesignStyles, /button:active:not\(:disabled\),\s*\.btn:active:not\(:disabled\)\s*\{[^}]*transform:\s*translateY\(2px\)/su);
  assert.match(redesignStyles, /\.btn\s*\{[^}]*min-height:\s*44px/su);
  assert.match(redesignStyles, /\.btn:focus-visible\s*\{[^}]*outline:\s*3px/su);
  assert.match(mutaalaaStyles, /\.neu-button\s*\{[^}]*border:\s*1px\s+solid\s+var\(--border-subtle\)/su);
  assert.match(mutaalaaStyles, /\.neu-button\s*\{[^}]*white-space:\s*normal/su);
  assert.doesNotMatch(mutaalaaStyles, /\.neu-button\s*\{[^}]*border-bottom-width:\s*4px/su);
  assert.match(mutaalaaStyles, /\.neu-button:hover:not\(:disabled\)\s*\{[^}]*translateY\(-1px\)/su);
  assert.match(mutaalaaStyles, /\.neu-button:active:not\(:disabled\)\s*\{[^}]*translateY\(1px\)/su);
});

test("catalog filters and Mutaalaa icon actions meet 44px touch targets", () => {
  assert.match(redesignStyles, /\.quick-filter-button\s*\{[^}]*min-height:\s*44px/su);
  assert.match(redesignStyles, /\.saved-filter-toggle\s*\{[^}]*min-height:\s*44px/su);
  assert.match(styles, /\.maktabah-sound-toggle\s*\{[^}]*min-width:\s*44px/su);
  assert.match(styles, /\.theme-toggle\s*\{[^}]*min-width:\s*44px/su);
  assert.match(styles, /\.saved-toggle\s*\{[^}]*height:\s*44px/su);
  assert.match(styles, /\.sort-control select\s*\{[^}]*height:\s*44px/su);
  assert.match(redesignStyles, /\.sort-control select\s*\{[^}]*height:\s*44px/su);
  assert.match(styles, /\.view-button\s*\{[^}]*min-width:\s*44px/su);
  assert.match(redesignStyles, /\.view-button\s*\{[^}]*min-width:\s*44px[^}]*height:\s*44px/su);
  assert.match(mutaalaaStyles, /#header-bar \.header-tools \.neu-button\s*\{[^}]*min-width:\s*44px/su);
  assert.match(mutaalaaStyles, /\.maktabah-search-submit\s*\{[^}]*min-width:\s*44px/su);
});

test("Dersler favorite, collection, and PDF actions meet 44px touch targets", () => {
  for (const selector of [".dersler-saved-toggle", ".drive-toggle-all"]) {
    assert.match(redesignStyles, new RegExp(`${selector.replace(".", "\\.")}\\s*\\{[^}]*min-height:\\s*44px`, "su"));
  }
  assert.match(redesignStyles, /\.lesson-link,\s*\.mektubat-pdf-download,\s*\.mektubat-pdf-offline\s*\{[^}]*min-height:\s*44px/su);
});
