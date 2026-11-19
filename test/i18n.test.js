import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  applyTranslations,
  applyLocale,
  formatNumber,
  getLocale,
  resolveLocale,
  setTranslatedAttribute,
  setTranslatedText,
  setLocale,
  supportedLocales,
  translationMessages,
  translate
} from "../src/i18n.js";

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

const catalogTranslationKeys = [
  "skip.catalog",
  "site.title",
  "site.description",
  "site.home",
  "navigation.main",
  "navigation.catalog",
  "navigation.dersler",
  "navigation.mutaalaa",
  "language.label",
  "saved.label",
  "saved.aria",
  "saved.filter",
  "saved.close",
  "saved.empty",
  "saved.unavailable",
  "saved.remove",
  "saved.surah",
  "saved.juz",
  "history.title",
  "history.open",
  "history.remove",
  "history.removeTitle",
  "history.storageWarning",
  "hero.eyebrow",
  "hero.title",
  "hero.description",
  "hero.catalog",
  "hero.dersler",
  "catalog.eyebrow",
  "catalog.title",
  "filter.aria",
  "filter.explore",
  "common.reset",
  "filter.category",
  "category.all",
  "subject.all",
  "subject.needsReview",
  "subject.list.aria",
  "subject.quickFilters.aria",
  "subject.tafsir",
  "subject.fikih-hukum-islam",
  "subject.quran",
  "subject.tajwid-qiraat",
  "subject.usul-fikih",
  "subject.hadis",
  "subject.usul-hadis",
  "subject.aqidah-kalam",
  "subject.bahasa-arab",
  "subject.sejarah-tarikh",
  "subject.dakwah",
  "subject.tanya-jawab-islam",
  "language.name.id",
  "language.name.ar",
  "language.name.en",
  "language.name.tr",
  "language.name.unknown",
  "search.aria",
  "search.placeholder",
  "sort.label",
  "sort.az",
  "sort.za",
  "view.aria",
  "view.grid",
  "view.list",
  "pagination.aria",
  "pagination.previous",
  "pagination.next",
  "pagination.indicator",
  "results.range",
  "results.empty",
  "empty.favorites.title",
  "empty.notFound.title",
  "empty.favorites.text",
  "empty.notFound.text",
  "empty.reset",
  "book.read",
  "book.save",
  "book.remove",
  "toast.saved",
  "toast.removed",
  "favorites.storageWarning",
  "footer.description",
  "reader.eyebrow",
  "reader.toc.toggle",
  "reader.toc.show",
  "reader.toc.hide",
  "reader.edition.aria",
  "reader.edition.pdf",
  "reader.edition.text",
  "reader.original.open",
  "reader.close",
  "reader.toc.aria",
  "reader.toc.title",
  "reader.toc.empty",
  "reader.text.aria",
  "reader.page",
  "reader.edition.reviewed",
  "reader.edition.original",
  "reader.status.noText",
  "reader.pdf.title",
  "reader.download",
  "reader.offline.save",
  "reader.offline.remove",
  "reader.offline.saving",
  "reader.offline.saved",
  "reader.offline.removed",
  "reader.offline.progress",
  "reader.offline.unavailable",
  "reader.offline.quotaError",
  "reader.offline.error",
  "reader.offline.storageError",
  "reader.offline.open",
  "reader.offline.opening"
];

const derslerTranslationKeys = [
  "skip.dersler",
  "dersler.page.title",
  "dersler.page.description",
  "dersler.site.home",
  "dersler.navigation.main",
  "dersler.hero.eyebrow",
  "dersler.hero.summary",
  "dersler.search.label",
  "dersler.search.placeholder",
  "dersler.category.label",
  "dersler.category.all",
  "dersler.quickFilters.aria",
  "dersler.quickFilters.all",
  "dersler.quickFilters.collections",
  "dersler.saved.label",
  "dersler.saved.aria",
  "dersler.favorite.save",
  "dersler.favorite.remove",
  "dersler.favorite.saved",
  "dersler.favorite.removed",
  "dersler.favorite.storageWarning",
  "dersler.catalog.aria",
  "dersler.catalog.title",
  "dersler.courses.openAll",
  "dersler.courses.closeAll",
  "dersler.continue.title",
  "dersler.continue.status",
  "dersler.offline.title",
  "dersler.offline.initial",
  "dersler.mektubat.volume.label",
  "dersler.mektubat.volume.all",
  "dersler.mektubat.volume",
  "dersler.mektubat.volume1",
  "dersler.mektubat.volume2",
  "dersler.mektubat.volume3",
  "dersler.mektubat.search.label",
  "dersler.mektubat.search.placeholder",
  "dersler.emsile.title",
  "dersler.emsile.intro",
  "dersler.emsile.offline",
  "dersler.empty.title",
  "dersler.empty.body",
  "dersler.favorite.emptyTitle",
  "dersler.favorite.emptyBody",
  "dersler.empty.reset",
  "dersler.dialog.close",
  "dersler.action.close",
  "dersler.dialog.note",
  "dersler.footer",
  "dersler.action.resume",
  "dersler.action.delete",
  "dersler.action.play",
  "dersler.action.downloadVideo",
  "dersler.action.saveOffline",
  "dersler.action.removeOffline",
  "dersler.action.openPdf",
  "dersler.action.download",
  "dersler.action.previous",
  "dersler.action.next",
  "dersler.action.unavailable",
  "dersler.action.openLesson",
  "dersler.action.openKitab",
  "dersler.action.openVideoLesson",
  "dersler.label.lesson",
  "dersler.label.lessonShort",
  "dersler.label.lessonCount",
  "dersler.label.emsileLesson",
  "dersler.label.resumeProgress",
  "dersler.label.kitabCourse",
  "dersler.label.courseLesson",
  "dersler.label.video",
  "dersler.label.savedOffline",
  "dersler.label.pdfUnavailable",
  "dersler.label.pdfCount",
  "dersler.label.collectionCount",
  "dersler.label.itemCount",
  "dersler.label.fileRange",
  "dersler.label.itemRange",
  "dersler.accessible.play",
  "dersler.accessible.player",
  "dersler.accessible.closePlayer",
  "dersler.accessible.downloadVideo",
  "dersler.accessible.removeHistory",
  "dersler.accessible.removeDownload",
  "dersler.accessible.saveOffline",
  "dersler.accessible.removeOffline",
  "dersler.accessible.openPdf",
  "dersler.accessible.downloadPdf",
  "dersler.accessible.fileNavigation",
  "dersler.accessible.openLesson",
  "dersler.accessible.openKitab",
  "dersler.accessible.openVideoLesson",
  "dersler.status.historyUnavailable",
  "dersler.status.historyRemoved",
  "dersler.status.lessonUnavailable",
  "dersler.status.resuming",
  "dersler.status.progressNotSaved",
  "dersler.status.offlineStoreUnavailable",
  "dersler.status.offlineSummary",
  "dersler.status.offlineEmpty",
  "dersler.status.deleteConfirmation",
  "dersler.status.downloadRemoved",
  "dersler.status.downloadDeleteError",
  "dersler.status.downloadListError",
  "dersler.status.resumeFrom",
  "dersler.status.offlineNotOpen",
  "dersler.status.connectAndSave",
  "dersler.status.connectOrSave",
  "dersler.status.sourceUnavailable",
  "dersler.status.playingOffline",
  "dersler.status.playingCloud",
  "dersler.status.playErrorFile",
  "dersler.status.playErrorConnection",
  "dersler.status.pressPlay",
  "dersler.status.downloadingRemove",
  "dersler.status.downloadingPrepare",
  "dersler.status.storageMayEvict",
  "dersler.status.downloadProgress",
  "dersler.status.savedOnDevice",
  "dersler.status.quotaExceeded",
  "dersler.status.saveError",
  "dersler.status.waitingUpload",
  "dersler.status.waitingCloud",
  "dersler.status.pdfNote",
  "dersler.status.pageNotReady",
  "dersler.status.browserNoOffline",
  "dersler.status.offlineUnreadable",
  "dersler.status.visibleCount"
];

test("supports Indonesian, Turkish, English, and Arabic locales", () => {
  assert.deepEqual(supportedLocales, ["id", "tr", "en", "ar"]);
});

test("a valid saved locale takes precedence over browser preferences", () => {
  assert.equal(resolveLocale({
    storedLocale: "tr",
    preferredLanguages: ["ar-EG", "en-US"]
  }), "tr");
});

test("browser language tags resolve to a supported locale", () => {
  assert.equal(resolveLocale({
    storedLocale: "unsupported",
    preferredLanguages: ["fr-FR", "ar-EG", "en-US"]
  }), "ar");
});

test("unsupported saved and browser locales fall back to Indonesian", () => {
  assert.equal(resolveLocale({
    storedLocale: "de",
    preferredLanguages: ["fr-FR"]
  }), "id");
});

test("getLocale resolves browser preferences without persisting an implicit choice", () => {
  const storage = createStorage();
  assert.equal(getLocale({ storage, preferredLanguages: ["tr-TR"] }), "tr");
  assert.equal(storage.getItem("maktabah-locale"), null);
});

test("setLocale persists the locale and applies the correct document direction", () => {
  const storage = createStorage();
  const attributes = {};
  const root = { setAttribute: (name, value) => { attributes[name] = value; } };

  setLocale("ar", { storage, root });

  assert.equal(storage.getItem("maktabah-locale"), "ar");
  assert.equal(attributes.lang, "ar");
  assert.equal(attributes.dir, "rtl");
});

test("LTR locales set their own language tag and left-to-right direction", () => {
  const attributes = {};
  const root = { setAttribute: (name, value) => { attributes[name] = value; } };

  applyLocale("tr", root);

  assert.equal(attributes.lang, "tr");
  assert.equal(attributes.dir, "ltr");
});

test("translation lookup uses the active locale and rejects missing keys", () => {
  setLocale("tr", { storage: createStorage(), root: { setAttribute() {} } });
  assert.equal(translate("language.label"), "Dil");
  assert.throws(() => translate("missing.translation.key"), /missing.translation.key/);
});

test("setLocale rejects unsupported locale identifiers", () => {
  assert.throws(
    () => setLocale("de", { storage: createStorage(), root: { setAttribute() {} } }),
    /Unsupported locale/
  );
});

test("catalog and reader interface strings exist in all four locales", () => {
  for (const locale of supportedLocales) {
    setLocale(locale, { storage: createStorage(), root: { setAttribute() {} } });
    for (const key of catalogTranslationKeys) {
      assert.doesNotThrow(() => translate(key), `${locale} is missing ${key}`);
    }
  }
});

test("Quran search and tafsir interface strings exist in all four locales", () => {
  const keys = [
    "quran.mushaf.open",
    "quran.study.tafsirPageDescription",
    "quran.search.contentLabel",
    "quran.search.contentPlaceholder",
    "quran.search.prompt",
    "quran.search.loading",
    "quran.search.error",
    "quran.search.results",
    "quran.search.noResults",
    "quran.search.retry",
    "quran.tafsir.title",
    "quran.tafsir.description",
    "quran.tafsir.sourceLabel",
    "quran.tafsir.source.qurtubi",
    "quran.tafsir.source.tabari",
    "quran.tafsir.source.ibnKathir",
    "quran.tafsir.volumeLabel",
    "quran.tafsir.partLabel",
    "quran.tafsir.pageNavigation",
    "quran.tafsir.pageLabel",
    "quran.tafsir.previous",
    "quran.tafsir.next",
    "quran.tafsir.loading",
    "quran.tafsir.error",
    "quran.tafsir.pageUnavailable",
    "quran.tafsir.provenance",
    "quran.tafsir.ocr",
    "quran.tafsir.pdfText",
    "quran.tafsir.lowConfidence",
    "quran.tafsir.retry",
    "quran.tafsir.open"
  ];

  for (const locale of supportedLocales) {
    setLocale(locale, { storage: createStorage(), root: { setAttribute() {} } });
    for (const key of keys) {
      assert.doesNotThrow(() => translate(key), `${locale} is missing ${key}`);
    }
  }
});

test("Dersler interface strings exist in all four locales", () => {
  for (const locale of supportedLocales) {
    setLocale(locale, { storage: createStorage(), root: { setAttribute() {} } });
    for (const key of derslerTranslationKeys) {
      assert.doesNotThrow(() => translate(key), `${locale} is missing ${key}`);
    }
  }
});

test("Mutaalaa navigation labels are localized in all four locales", () => {
  const expected = {
    id: "Belajar",
    tr: "Mütalaa",
    en: "Study",
    ar: "المطالعة"
  };

  for (const locale of supportedLocales) {
    assert.equal(translationMessages[locale]["navigation.mutaalaa"], expected[locale]);
  }
});

test("Emsile lesson titles are translated in all four locales", () => {
  const expected = {
    id: "Kitap Amsilah — Pelajaran 01",
    tr: "Kitap Amsilah — Ders 01",
    en: "Kitap Amsilah — Lesson 01",
    ar: "Kitap Amsilah — الدرس 01"
  };

  for (const [locale, title] of Object.entries(expected)) {
    setLocale(locale, { storage: createStorage(), root: { setAttribute() {} } });
    assert.equal(translate("dersler.label.emsileLesson", { number: "01" }), title);
  }
});

test("every Dersler translation key referenced by HTML or runtime exists in all locales", async () => {
  const [page, script] = await Promise.all([
    readFile(new URL("../dersler.html", import.meta.url), "utf8"),
    readFile(new URL("../src/dersler.js", import.meta.url), "utf8")
  ]);
  const keys = new Set(
    [...`${page}\n${script}`.matchAll(/["'](dersler\.[\w.]+)["']/gu)]
      .map((match) => match[1])
  );
  assert.ok(keys.size > 0);
  for (const locale of supportedLocales) {
    setLocale(locale, { storage: createStorage(), root: { setAttribute() {} } });
    for (const key of keys) {
      assert.doesNotThrow(() => translate(key), `${locale} is missing ${key}`);
    }
  }
});

test("applyTranslations updates marked text, placeholders, and accessible names", () => {
  const nodes = [
    { dataset: { i18n: "navigation.catalog" }, textContent: "" },
    { dataset: { i18nPlaceholder: "search.placeholder" }, placeholder: "" },
    { dataset: { i18nAriaLabel: "search.aria" }, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } }
  ];
  const root = {
    querySelectorAll(selector) {
      const property = {
        "[data-i18n]": "i18n",
        "[data-i18n-placeholder]": "i18nPlaceholder",
        "[data-i18n-aria-label]": "i18nAriaLabel",
        "[data-i18n-title]": "i18nTitle"
      }[selector];
      if (!property) return [];
      return nodes.filter((node) => Object.hasOwn(node.dataset, property));
    }
  };
  setLocale("en", { storage: createStorage(), root: { setAttribute() {} } });

  applyTranslations(root);

  assert.equal(nodes[0].textContent, "Book catalog");
  assert.equal(nodes[1].placeholder, "Search titles or subjects…");
  assert.equal(nodes[2].attributes["aria-label"], "Search kitab titles or subjects");
});

test("dynamic translations reapply values and accessible names after a locale change", () => {
  const node = {
    dataset: {},
    textContent: "",
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; }
  };
  const root = {
    querySelectorAll(selector) {
      return selector === "[data-i18n]" || selector === "[data-i18n-aria-label]"
        ? [node]
        : [];
    }
  };
  setTranslatedText(node, "dersler.label.lesson", { number: 12 });
  setTranslatedAttribute(node, "aria-label", "dersler.accessible.player", { title: "Emsile 12" });

  setLocale("en", { storage: createStorage(), root: { setAttribute() {} } });
  applyTranslations(root);
  assert.equal(node.textContent, "Lesson 12");
  assert.equal(node.attributes["aria-label"], "Video player for Emsile 12");

  setLocale("ar", { storage: createStorage(), root: { setAttribute() {} } });
  applyTranslations(root);
  assert.equal(node.textContent, `الدرس ${new Intl.NumberFormat("ar").format(12)}`);
  assert.equal(node.attributes["aria-label"], "مشغل الفيديو: Emsile 12");
});

test("formatNumber follows the active locale", () => {
  setLocale("ar", { storage: createStorage(), root: { setAttribute() {} } });
  assert.equal(formatNumber(1234), new Intl.NumberFormat("ar").format(1234));
});
