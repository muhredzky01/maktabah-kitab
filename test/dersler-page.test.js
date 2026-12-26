import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const page = await readFile(new URL("../dersler.html", import.meta.url), "utf8");
const script = await readFile(new URL("../src/dersler.js", import.meta.url), "utf8");
const favoriteStore = await readFile(new URL("../src/derslerFavorites.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
const redesignStyles = await readFile(new URL("../src/redesign.css", import.meta.url), "utf8");
const { videoCourses } = await import("../src/videoCourses.js");
const buttonEffectsStyles = await readFile(
  new URL("../public/maktabah-assets/button-effects.css", import.meta.url),
  "utf8"
);

test("all lesson sources render in one shared collection panel", () => {
  assert.match(page, /<section class="lesson-collection-panel"/);
  assert.match(page, /id="emsile-collection"/);
  assert.match(page, /id="drive-video-courses"/);
  assert.match(page, /id="mektubat-kirk-mana-courses"/);
  assert.match(page, /id="resource-groups"/);
  assert.doesNotMatch(page, /id="(?:emsile-video-section|drive-video-section|telegram-section)"/);
});

test("catalog count stays with its heading and separate from the bulk action", () => {
  const resultsBar = page.match(/<div class="lesson-results-bar">([\s\S]*?)<\/div>\s*<div class="lesson-collections">/);
  assert.ok(resultsBar, "expected a catalog results bar");
  assert.match(resultsBar[1], /lesson-results-heading[\s\S]*lesson-results-title[\s\S]*resource-count/);
  assert.match(resultsBar[1], /lesson-results-actions[\s\S]*toggle-all-courses/);
});

test("Emsile lessons begin in a collapsed collection disclosure", () => {
  const disclosure = page.match(
    /<details class="drive-video-course lesson-collection-disclosure emsile-collection" id="emsile-collection">([\s\S]*?)<\/details>/
  );
  assert.ok(disclosure, "expected an Emsile disclosure");
  assert.doesNotMatch(disclosure[0].slice(0, disclosure[0].indexOf(">")), /\bopen\b/);
  assert.match(disclosure[1], /<summary class="drive-video-course-summary">[\s\S]*?drive-video-course-title/);
  assert.match(disclosure[1], /drive-video-course-count/);
  assert.doesNotMatch(disclosure[1].split("</summary>")[0], /eyebrow/);
  assert.match(disclosure[1], /id="emsile-video-list"/);
});

test("video course summaries use the shared cover and a concise course description", async () => {
  const summaryStyles = [...styles.matchAll(/\.drive-video-course-summary\s*\{([^}]*)\}/g)]
    .map((match) => match[1]);
  const renderer = script.match(/function renderVideoCourses\(lessons\)\s*\{([\s\S]*?)\n\}/u)?.[1];

  assert.ok(summaryStyles.length > 0, "expected a collection summary layout");
  assert.ok(renderer, "expected the video-course renderer");
  assert.match(renderer, /createDersCover/u);
  assert.match(renderer, /course\.description/u);
  assert.match(renderer, /summary\.append\(cover,\s*copy,\s*count\)/u);
  assert.match(renderer, /copy\.append\(title,\s*description\)/u);
  assert.ok(videoCourses.length > 0, "expected lesson course data");
  assert.ok(videoCourses.every((course) => course.description && course.arabicTitle));
  assert.match(redesignStyles, /\.drive-video-course-summary\s*\{[^}]*display:\s*grid/su);
  assert.match(redesignStyles, /\.drive-video-course-cover\s*\{[^}]*aspect-ratio:\s*2\s*\/\s*3/su);
});

test("course descriptions are localized in all four supported languages", async () => {
  const locales = ["id", "tr", "en", "ar"];
  assert.ok(videoCourses.length > 0, "expected lesson course data");
  for (const course of videoCourses) {
    for (const locale of locales) {
      assert.equal(
        typeof course.description[locale],
        "string",
        `${course.id} needs a ${locale} description`
      );
      assert.ok(course.description[locale].trim().length > 0);
    }
  }
});

test("catalog toolbar wraps its controls on narrow mobile screens", () => {
  assert.match(
    styles,
    /@media \(max-width: 390px\)[\s\S]*?\.catalog-toolbar\s*\{[^}]*flex-wrap:\s*wrap/
  );
});

test("Dersler collection and toolbar controls meet 44px touch targets", () => {
  assert.match(styles, /\.lesson-pill\s*\{[^}]*min-height:\s*44px/u);
  assert.match(styles, /\.dersler-saved-toggle\s*\{[^}]*min-height:\s*44px/u);
  assert.match(styles, /\.lesson-category select\s*\{[^}]*min-height:\s*(?:4[4-9]|[5-9]\d|\d{3,})px/u);
});

test("Dersler search control does not grow to the toolbar height on mobile", () => {
  assert.match(
    redesignStyles,
    /@media \(max-width:\s*720px\)\s*\{(?:(?!\n\}).)*?\.lesson-search\s*\{[^}]*flex:\s*0 1 auto;/su
  );
});

test("Dersler hero artwork stays compact and centered at tablet widths", () => {
  const tabletHeroRule = redesignStyles.match(
    /@media \(min-width:\s*721px\)\s*and\s*\(max-width:\s*980px\)\s*\{\s*\.dersler-hero \.catalog-hero-art\s*\{([^}]*)\}\s*\}/u
  );

  assert.ok(tabletHeroRule, "expected a tablet-specific study hero layout");
  assert.match(tabletHeroRule[1], /width:\s*min\(100%,\s*420px\)/u);
  assert.match(tabletHeroRule[1], /flex:\s*none/u);
  assert.match(tabletHeroRule[1], /align-self:\s*center/u);
});

test("video collections retain accessible controls and lazy rendering", () => {
  assert.match(redesignStyles, /\.lesson-pill\s*\{[^}]*min-height:\s*44px/u);
  assert.match(redesignStyles, /\.lesson-pill\s*\{[^}]*touch-action:\s*manipulation/u);
  assert.match(redesignStyles, /button:active:not\(:disabled\),\s*\.btn:active:not\(:disabled\)\s*\{[^}]*transform:\s*translateY\(2px\) !important/su);
  assert.match(redesignStyles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.lesson-pill:active,\s*\.video-thumb-play-btn:active\s*\{[^}]*transform:\s*none/u);
  assert.match(styles, /\.drive-video-course-summary:focus-visible\s*\{[^}]*outline:\s*3px/u);
  assert.match(redesignStyles, /\.video-thumb-play-btn\s*\{[^}]*touch-action:\s*manipulation/u);
  assert.match(buttonEffectsStyles, /\.maktabah-sound-toggle\s*\{[^}]*box-shadow:\s*none/u);
  assert.match(script, /courseRenderObserver\.observe\(group\)/u);
});

test("Dersler desktop and mobile navigation expose all catalog destinations", () => {
  const destinations = ["/index.html#katalog", "/quran", "/dersler.html", "/mutaalaa.html"];
  for (const navClass of ["main-nav", "mobile-nav"]) {
    const navigation = page.match(
      new RegExp(`<nav\\b[^>]*class="[^"]*\\b${navClass}\\b[^"]*"[^>]*>[\\s\\S]*?<\\/nav>`, "u")
    )?.[0];
    assert.ok(navigation, `expected ${navClass}`);
    const links = [...navigation.matchAll(/<a\b[^>]*href="([^"]+)"/gu)].map(([, href]) => href);
    assert.deepEqual(links, destinations);
  }
});

test("Dersler reserves the rendered collection height only in the tablet band", () => {
  const tabletRule = styles.match(
    /@media \(min-width:\s*721px\)\s+and\s+\(max-width:\s*980px\)\s*\{\s*\.lesson-collections\s*\{([^}]*)\}\s*\}/
  );
  const defaultRule = styles.match(/\.lesson-collections\s*\{([^}]*)\}/);

  assert.ok(tabletRule, "expected a tablet-only collection reservation");
  assert.match(tabletRule[1], /min-height:\s*300px;/);
  assert.ok(defaultRule, "expected the existing collection grid rule");
  assert.doesNotMatch(defaultRule[1], /min-height:/);
});

test("cloud and Telegram collection disclosures start closed and open only for matching filters", () => {
  assert.match(script, /group\.className = "drive-video-course lesson-collection-disclosure"/);
  assert.match(script, /group\.open\s*=\s*hasActiveFilter\s*\?[\s\S]*?courseLessonsForView\.length/);
  assert.match(script, /:\s*expandedCourses\.has\(course\.id\)/);
  assert.match(script, /section\.className = "drive-video-course lesson-collection-disclosure telegram-resource-group"/);
  assert.match(script, /section\.open\s*=\s*hasActiveFilter[\s\S]*?group\.resources\.length/);
  assert.match(script, /:\s*expandedTelegramGroups\.has\(group\.category\)/);
});

test("video lessons are paged and rendered only for expanded courses", () => {
  const renderer = script.match(/function renderVideoCourses\(lessons\)\s*\{([\s\S]*?)\n\}/)?.[1];

  assert.ok(renderer, "expected the video-course renderer");
  assert.match(script, /const coursePageSize = 12/);
  assert.match(renderer, /if \(group\.open\)\s*\{\s*if \(courseRenderObserver\)/);
  assert.match(renderer, /courseRenderObserver\.observe\(group\)/);
  assert.match(renderer, /else\s*\{\s*renderCourseLessonPage\(/);
  assert.match(script, /driveVideoCourses\.addEventListener\("click"/);
});

test("expanded video courses render near the viewport without rebuilding every filter", () => {
  const renderer = script.match(/function renderVideoCourses\(lessons\)\s*\{([\s\S]*?)\n\}/)?.[1];
  const paginationHandler = script.match(
    /driveVideoCourses\.addEventListener\("click",\s*\(event\)\s*=>\s*\{([\s\S]*?)\n\}\);/
  )?.[1];

  assert.ok(renderer, "expected the video-course renderer");
  assert.ok(paginationHandler, "expected delegated video-course pagination");
  assert.match(script, /new IntersectionObserver\(/);
  assert.match(renderer, /courseRenderObserver\.observe\(group\)/);
  assert.match(paginationHandler, /renderCourseLessonPage\(/);
  assert.doesNotMatch(paginationHandler, /renderResources\(/);
});

test("Dersler avoids unverified quality and completeness claims", () => {
  assert.match(page, /Jelajahi \d+ pelajaran video/);
  assert.match(page, /479 berkas Mektubat Kırk Mana/);
  assert.match(page, /5 tautan koleksi/);
  assert.doesNotMatch(page, /tersedia lengkap/);
  assert.match(script, /setTranslatedText\(durationBadge, "dersler\.label\.lessonShort"\)/);
  assert.doesNotMatch(script, /HD\s*·\s*Video Ders/);
});

test("quick filters use clean category names without item counts", () => {
  const pills = page.match(/<button class="lesson-pill[^"]*"[^>]*>[^<]+<\/button>/g) ?? [];
  assert.ok(pills.length > 0, "expected quick filter buttons");
  assert.ok(pills.every((pill) => !/\(\d+/.test(pill)), "quick filters should not show counts");
  assert.match(page, /data-category="Emsile">Kitap Amsilah<\/button>/);
  assert.match(page, /data-category="Mektubat KIRK MANA">Mektubat Kırk Mana<\/button>/);
});

test("Emsile collection is presented as Kitap Amsilah", () => {
  assert.match(page, /class="drive-video-course-title" data-i18n="dersler\.emsile\.title">Kitap Amsilah<\/span>/);
});

test("Emsile lesson titles use the active interface language", () => {
  const renderer = script.match(/function createVideoCard\(video\)\s*\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(renderer, "expected the Emsile video-card renderer");
  assert.match(renderer, /setLessonTitle\(title,\s*video/);
  assert.match(script, /function isEmsileLesson\(video\)\s*\{\s*return video\?\.courseId === "emsile" \|\| video\?\.id\?\.startsWith\("emsile-"\);/);
  assert.match(script, /function setLessonTitle\([\s\S]*?setTranslatedText\(element,\s*"dersler\.label\.emsileLesson"/);
  assert.doesNotMatch(renderer, /title\.textContent\s*=\s*displayTitle/);
});

test("unverified Emsile lessons show an unavailable state and disable playback", async () => {
  const renderer = script.match(/function createVideoCard\(video\)\s*\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(renderer, "expected the Emsile video-card renderer");
  assert.match(renderer, /isEmsileVideoAvailable\(video,\s*sourceUrl\)/);
  assert.match(renderer, /availabilityLabel\.hidden = sourceAvailable \|\| saved/);
  assert.match(renderer, /thumbnail\.setUnavailable\(!playable\)/);
  assert.match(renderer, /playButton\.disabled = !playable/);
  assert.match(script, /video-thumb-overlay-unavailable/);
  assert.match(script, /overlay\.replaceChildren\(unavailableIcon\)/);
  assert.match(script, /aria-disabled", "true"/);

  const styles = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  const unavailableOverlay = styles.match(/\.video-thumb-overlay-unavailable\s*\{([^}]+)\}/)?.[1];
  assert.ok(unavailableOverlay, "expected the unavailable thumbnail overlay styles");
  assert.match(unavailableOverlay, /background:\s*transparent/u);
  assert.match(unavailableOverlay, /pointer-events:\s*none/u);
});

test("closed Emsile collections defer video-card rendering until expanded", () => {
  const renderer = script.match(/function renderEmsileVideos\(videos\)\s*\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(renderer, "expected the Emsile video renderer");
  assert.match(renderer, /if \(!emsileCollection\.open\)/);
  assert.match(script, /emsileCollection\.addEventListener\("toggle",\s*\(\)\s*=>\s*\{\s*renderEmsileVideos\(emsileVideosForView\)/);
  assert.match(script, /emsileVideosForView = filteredVideos/);
});

test("Mektubat Kırk Mana is discoverable and its PDFs have reader and download actions", () => {
  assert.match(page, /data-category="Mektubat KIRK MANA">Mektubat Kırk Mana<\/button>/);
  assert.match(script, /filterMektubatPdfCollections\(\{[\s\S]*query:\s*searchInput\.value,[\s\S]*category,/);
  assert.match(script, /getMektubatPdfUrl\(file\.key, KITAP_MEDIA_BASE_URL\)/);
  assert.match(script, /getMektubatPdfUrl\(file\.key, KITAP_MEDIA_BASE_URL, true\)/);
  assert.match(script, /setTranslatedText\(openLink, "dersler\.action\.openPdf"\)/);
  assert.match(script, /setTranslatedText\(downloadLink, "dersler\.action\.download"\)/);
  assert.match(script, /sourceVolumeTitle/);
});

test("Mektubat PDFs expose an accessible in-app reader dialog", () => {
  assert.match(page, /<dialog id="mektubat-pdf-dialog"[^>]*aria-labelledby="mektubat-pdf-dialog-title"/);
  assert.match(page, /id="mektubat-pdf-dialog-title"/);
  assert.match(page, /id="mektubat-pdf-frame"/);
  assert.match(script, /offlinePdfStore\.save\(/);
  assert.match(script, /offlinePdfStore\.remove\(/);
});

test("Mektubat PDF list stays paginated and uses the shared collection cover", () => {
  assert.match(script, /const mektubatPageSize = 20/);
  assert.match(script, /collection\.files\.slice\(firstFile, firstFile \+ mektubatPageSize\)/);
  assert.match(script, /mektubatPageByCollection\.set\(collection\.id, page \+ 1\)/);
  assert.match(script, /setTranslatedText\(status, "dersler\.label\.fileRange"/);
  assert.match(script, /title\.textContent = collection\.title/);
  assert.match(script, /createDersCover\(document,\s*\{\s*title:\s*collection\.title/u);
  assert.match(script, /drive-video-course-cover/u);
});

test("Mektubat exposes dedicated cilt and Mektub search controls", () => {
  assert.match(page, /id="mektubat-search-tools"[^>]*hidden/);
  assert.match(page, /id="mektubat-volume-filter"/);
  assert.match(page, /id="mektubat-number-search"/);
  assert.match(script, /volume:\s*category === "Mektubat KIRK MANA"\s*\?\s*mektubatVolumeFilter\.value/);
  assert.match(script, /mektubQuery:\s*category === "Mektubat KIRK MANA"\s*\?\s*mektubatNumberSearch\.value/);
});

test("Dersler uses shared book covers for lesson and collection summaries", () => {
  assert.doesNotMatch(page, /dersler-hero-books|collection-cover/u);
  assert.match(script, /createDersCover\(document,\s*\{\s*title:\s*course\.title/u);
  assert.match(script, /createDersCover\(document,\s*\{\s*title:\s*group\.category/u);
  assert.match(redesignStyles, /\.drive-video-course-cover\s*\{/u);
  assert.match(page, /id="emsile-video-list"/u);
  assert.match(script, /summary\.append\(cover,\s*copy,\s*count\)/u);
});

test("Dersler summaries no longer expose file-size or storage-count copy", () => {
  assert.doesNotMatch(page, /239\s*MiB/u);
  assert.doesNotMatch(page, /dersler\.emsile\.offline/u);
  assert.match(page, /id="dersler-saved-count" class="visually-hidden"/u);
  assert.match(script, /document\.documentElement\.classList\.add\("dersler-route"\)/u);
});

test("numbered Mektubat labels do not change source filenames used for downloads", () => {
  assert.match(script, /fileName\.textContent = file\.displayTitle/);
  assert.match(script, /downloadLink\.download = file\.name/);
});

test("catalog shells use shared accessible button effects without duplicate ripple handlers", async () => {
  const homePage = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(page, /maktabah-assets\/button-effects\.(?:css|js)/);
  assert.doesNotMatch(script, /import "\.\/buttonSplash\.js"/);
  assert.doesNotMatch(homePage, /import "\.\/buttonSplash\.js"/);
  assert.match(buttonEffectsStyles, /\.maktabah-sound-toggle/);
  assert.match(buttonEffectsStyles, /prefers-reduced-motion:\s*reduce/);
});

test("book catalog hero summarizes the collection in the redesign", async () => {
  const homePage = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(homePage, /hero-panel-calligraphy/);
  assert.match(homePage, /hero-stat--green/);
  assert.match(homePage, /id="hero-book-count"/);
});

test("mobile playback history and downloads use full-width panels", () => {
  assert.match(
    styles,
    /@media \(max-width: 720px\)[\s\S]*?\.local-media-tools:has\(#continue-watching:not\(\[hidden\]\)\)\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/
  );
});

test("continue-watching entries expose an accessible remove action", () => {
  const renderer = script.match(/function renderContinueWatching\(\)\s*\{([\s\S]*?)\n\}/)?.[1];
  assert.ok(renderer, "expected the continue-watching renderer");
  assert.match(renderer, /setTranslatedText\(removeButton, "dersler\.action\.delete"\)/);
  assert.match(renderer, /setTranslatedAttribute\(removeButton, "aria-label", "dersler\.accessible\.removeHistory"/);
  assert.match(renderer, /progressStore\.remove\(record\.id\)/);
  assert.match(renderer, /renderContinueWatching\(\)/);
});

test("Telegram lessons use the requested action label and safe external-link attributes", () => {
  assert.match(script, /const actionKey = resource\.title === "Mektubat 1-cilt ses kaydı"/);
  assert.match(script, /setTranslatedText\(action, actionKey\)/);
  assert.match(script, /action\.target = "_blank"/);
  assert.match(script, /action\.rel = "noopener noreferrer"/);
});

test("the collection filter is labeled Kitap and course controls use consistent wording", () => {
  assert.match(page, /data-category="telegram" data-i18n="dersler\.quickFilters\.collections">Koleksi Kitap<\/button>/);
  assert.match(script, /if \(category === "telegram"\) \{\s*setTranslatedText\(option, "dersler\.quickFilters\.collections"\)/);
  assert.match(script, /"Mektubat KIRK MANA"/);
  assert.match(script, /category === "Mektubat KIRK MANA"\s*\? "Mektubat Kırk Mana"/);
  assert.match(page, /id="toggle-all-courses"[^>]*>Buka Semua Kelas<\/button>/);
  assert.match(script, /anyClosed \? "dersler\.courses\.closeAll" : "dersler\.courses\.openAll"/);
});

test("video cards expose progress IDs and offline saves for cloud lessons", () => {
  assert.match(script, /function createVideoCard\(video\)[\s\S]*?card\.dataset\.videoId = video\.id/);
  assert.match(script, /function createCourseLessonCard\(lesson, course\)[\s\S]*?card\.dataset\.videoId = lesson\.id/);
  assert.match(script, /trackVideoProgress\(player, video, status\)/);
  assert.match(script, /trackVideoProgress\(player, lesson, status\)/);
  assert.match(script, /setTranslatedAttribute\(playButton, "aria-label", "dersler\.accessible\.play"/);
  assert.match(script, /offlineStore\.save\(lesson, mediaUrl/);
  assert.match(script, /offlineStore\.get\(lesson\.id\)/);
  assert.match(script, /URL\.createObjectURL\(record\.blob\)/);
  assert.match(script, /offlineReady = true/);
  assert.match(script, /await renderOfflineDownloads\(\)/);
  const courseCard = script.slice(script.indexOf("function createCourseLessonCard"));
  assert.ok(
    courseCard.indexOf("playButton.addEventListener(\"click\", startPlayback)") <
      courseCard.indexOf("if (mediaUrl)"),
    "saved videos should remain playable even when the remote source is unavailable"
  );
  assert.match(script, /setTranslatedText\(label, saved \? "dersler\.label\.savedOffline" : "dersler\.label\.video"\)/);
});

test("both pages expose the same persistent four-language selector", async () => {
  const homePage = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(page, /id="locale-select"[\s\S]*?value="ar">العربية/);
  assert.match(homePage, /id="locale-select"[\s\S]*?value="ar">العربية/);
  assert.match(script, /import \{[\s\S]*?applyTranslations,[\s\S]*?getLocale,[\s\S]*?setLocale/);
  assert.match(script, /applyTranslations\(document\)/);
  assert.match(script, /setLocale\(localeSelect\.value\)/);
  assert.match(page, /data-i18n="dersler\.hero\.summary"/);
  assert.match(page, /data-i18n-placeholder="dersler\.search\.placeholder"/);
});

test("Dersler initializes and synchronizes query and saved-only route state", () => {
  assert.match(script, /readCatalogRouteState\(window\.location\.search\)/u);
  assert.match(script, /searchInput\.value = initialRouteState\.query/u);
  assert.match(script, /let savedOnly = initialRouteState\.savedOnly/u);
  assert.match(script, /buildCatalogRouteUrl\(window\.location/u);
  assert.match(script, /syncCatalogRoute\(\)/u);
});

test("Dersler favorites cover videos, PDFs, and Telegram resources separately from downloads", () => {
  assert.match(page, /id="dersler-saved-toggle"/u);
  assert.match(script, /createDerslerFavoritesStore/u);
  assert.match(script, /importLegacyDerslerFavorites/u);
  assert.match(script, /maktabah-saved-items-v1-dersler-imported/u);
  assert.match(script, /setSavedItem\(\{\s*type:\s*"dersler-item"/u);
  assert.match(script, /window\.addEventListener\("storage"/u);
  assert.match(favoriteStore, /maktabah-dersler-favorites-v1/u);
  assert.match(script, /createDerslerFavoriteButton\(video\.id/u);
  assert.match(script, /createDerslerFavoriteButton\(lesson\.id/u);
  assert.match(script, /createDerslerFavoriteButton\(file\.key,\s*file\.displayTitle,\s*"pdf",\s*sourceId\)/u);
  assert.match(script, /createDerslerFavoriteButton\(resource\.id/u);
  assert.match(script, /const filteredResources =[\s\S]*?\.filter\(\(\{ id \}\) => isDerslerFavoriteVisible\(id\)\)/u);
  assert.match(script, /const filteredCourseLessons =[\s\S]*?\.filter\(\(\{ id \}\) => isDerslerFavoriteVisible\(id\)\)/u);
  assert.match(script, /filteredMektubatCollections[\s\S]*?isDerslerFavoriteVisible\(`mektubat:\$\{key\}`\)/u);
  assert.match(script, /savedOnly = !savedOnly/u);
});
