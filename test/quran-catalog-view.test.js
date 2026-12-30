import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { mountQuranCatalog, QURAN_MUSHAF_PDF_URL } from "../src/quran/catalogView.js";

test("Quran controls meet the shared 44px minimum touch target", async () => {
  const css = await readFile(new URL("../src/quran/quran.css", import.meta.url), "utf8");
  const interactiveSelectors = [
    ".quran-history-chip",
    ".quran-history-clear",
    ".quran-catalog-place-filter",
    ".quran-catalog-sort",
    ".quran-searchbar-clear",
    ".quran-main .quran-segmented > button",
    ".quran-main .quran-btn-sm.quran-btn-sm"
  ];

  for (const selector of interactiveSelectors) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    const rule = css.match(new RegExp(`${escaped}\\s*\\{[^}]*min-height:\\s*(\\d+)px`, "su"));
    assert.ok(rule, `${selector} must define a minimum height`);
    assert.equal(Number(rule[1]), 44, `${selector} must meet the 44px touch target`);
  }
});

test("Quran catalog controls use the shared touch and focus treatment", async () => {
  const css = await readFile(new URL("../src/quran/quran.css", import.meta.url), "utf8");

  assert.match(css, /@media \(max-width:\s*720px\)[\s\S]*\.quran-catalog-header-actions\s*\{[^}]*grid-column:\s*1/su);
  assert.match(css, /\.quran-catalog-tab\s*\{[^}]*min-height:\s*44px/su);
  assert.match(css, /\.quran-main :is\(button:not\(:disabled\), a\[href\]\):not\(\.quran-searchbar-clear\)\s*\{[^}]*touch-action:\s*manipulation/su);
  assert.match(css, /:not\(\.quran-searchbar-clear\):active\s*\{[^}]*transform:\s*translateY\(2px\)/su);
  assert.match(css, /\.quran-main :is\(button, a\.quran-btn, \.quran-tafsir-card-btn\)[^}]*min-height:\s*44px !important/su);
  assert.match(css, /\.quran-main \.quran-reader-back\.quran-reader-back,[\s\S]*?background:\s*var\(--q-strong\)/su);
  assert.match(css, /:not\(\.quran-searchbar-clear\)\s*\{[^}]*box-shadow:\s*0 3px 0/su);
  assert.match(css, /\.quran-main :is\(button:not\(:disabled\), a\[href\]\):focus-visible,[\s\S]*?outline:\s*3px\s+solid\s+var\(--focus\)/su);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.quran-main :is\(button:not\(:disabled\), a\.quran-btn:not\(\[aria-disabled="true"\]\)\):is\(:hover, :active\)\s*\{[^}]*transform:\s*none/su);
});

test("Quran catalog titles and the Mushaf back label remain fully visible", async () => {
  const css = await readFile(new URL("../src/quran/quran.css", import.meta.url), "utf8");
  const titleRule = css.match(/\.quran-catalog-item-title\s*\{([^}]*white-space:\s*normal[^}]*)\}/u)?.[1];
  const arabicRules = [...css.matchAll(/\.quran-main \.quran-catalog-cover-arabic\s*\{([^}]+)\}/gu)];
  const lastArabicRule = arabicRules.at(-1)?.[1];

  assert.ok(titleRule && lastArabicRule, "expected Quran catalog title styles");
  assert.match(titleRule, /white-space:\s*normal/u);
  assert.doesNotMatch(titleRule, /text-overflow:\s*ellipsis|overflow:\s*hidden/u);
  assert.match(lastArabicRule, /white-space:\s*normal/u);
  assert.doesNotMatch(lastArabicRule, /text-overflow:\s*ellipsis|overflow:\s*hidden/u);
  assert.doesNotMatch(css, /\.quran-mushaf-back \.quran-btn-label\s*\{[^}]*display:\s*none/u);
  assert.doesNotMatch(css, /\.quran-catalog-search-submit \.quran-btn-label\s*\{[^}]*display:\s*none/u);
  assert.doesNotMatch(css, /\.quran-reader-toolbar-actions \.quran-btn-label\s*\{[^}]*display:\s*none/u);
  assert.doesNotMatch(css, /\.quran-reader-page-(?:previous|next)[^{]*\{[^}]*font-size:\s*0/u);
  assert.doesNotMatch(css, /\.quran-mushaf-(?:previous|next) \.quran-btn-text\s*\{[^}]*display:\s*none/u);
  assert.doesNotMatch(css, /\.quran-tafsir-(?:previous|next)\.quran-btn\s*\{[^}]*display:\s*none/u);
  assert.doesNotMatch(css, /\.quran-settings-summary\s*\{[^}]*display:\s*none/u);
  assert.doesNotMatch(css, /\.quran-main\s*\{[^}]*overflow-x:\s*(?:clip|hidden)/u);
  assert.doesNotMatch(css, /\.quran-tafsir-cards-grid\s*\{[^}]*overflow:\s*hidden/u);
  assert.match(css, /\.quran-catalog-tabs\.quran-segmented\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/su);
  assert.match(css, /@media \(max-width:\s*480px\)[\s\S]*\.quran-main \.quran-mushaf-previous,[\s\S]*\.quran-main \.quran-mushaf-next\s*\{[^}]*min-height:\s*44px[^}]*white-space:\s*normal[^}]*overflow-wrap:\s*anywhere/su);
  const saveButtonRule = css.match(/\.quran-main \.quran-catalog-save\.quran-btn\.quran-btn\s*\{([^}]+)\}/u)?.[1];
  assert.ok(saveButtonRule, "expected Quran catalog save button styles");
  assert.doesNotMatch(saveButtonRule, /font-size:\s*0/u);
  assert.match(saveButtonRule, /min-width:\s*max-content\s*!important/u);
  assert.match(saveButtonRule, /flex-shrink:\s*0/u);
  assert.match(saveButtonRule, /white-space:\s*nowrap/u);
});

function createTestDocument() {
  function createElement(tagName) {
    const listeners = {};
    return {
      tagName,
      className: "",
      attributes: {},
      children: [],
      dataset: {},
      hidden: false,
      value: "",
      textContent: "",
      ownerDocument: document,
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      replaceChildren(...nodes) {
        this.children = nodes;
      },
      addEventListener(type, handler) {
        listeners[type] = handler;
      },
      dispatch(type, event = {}) {
        listeners[type]?.({ target: this, ...event });
      }
    };
  }

  const document = { createElement };
  return document;
}

function findByClass(root, className) {
  if (root.className?.split(/\s+/u).includes(className)) return root;
  for (const child of root.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

test("Quran catalog view shows the provider-unavailable state and retries on request", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  let retries = 0;
  const copy = {
    "quran.unavailable": "Catalog unavailable",
    "quran.retry": "Retry"
  };

  mountQuranCatalog({
    root,
    status: "error",
    error: { code: "QURAN_UNAVAILABLE" },
    translate: (key) => copy[key] ?? key,
    onRetry: () => { retries += 1; }
  });

  assert.equal(findByClass(root, "quran-catalog-message").textContent, "Catalog unavailable");
  findByClass(root, "quran-catalog-retry").dispatch("click");
  assert.equal(retries, 1);
});

test("Quran catalog keeps only useful header actions and links to Kitab", () => {
  const document = createTestDocument();
  const root = document.createElement("main");

  mountQuranCatalog({
    root,
    status: "ready",
    translate: (key) => (key === "quran.mushaf.open" ? "Open mushaf PDF" : key),
    formatNumber: String
  });

  assert.equal(findByClass(root, "quran-catalog-mushaf-link"), null);
  assert.equal(findByClass(root, "quran-catalog-kitap-link"), null);
});

test("Quran continue card exposes a clear-reading-history action", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  let cleared = 0;

  mountQuranCatalog({
    root,
    chapters: [{ id: 2, name_latin: "Al-Baqara" }],
    status: "ready",
    lastRead: { surah: 2, ayah: 255 },
    translate: (key) => ({
      "quran.continue.title": "Continue",
      "quran.continue.action": "Continue",
      "quran.continue.clear": "Clear history",
      "quran.openSurah": "Read",
      "quran.noResults": "No results"
    })[key] ?? key,
    formatNumber: String,
    onClearLastRead: () => { cleared += 1; }
  });

  const clear = findByClass(root, "quran-continue-clear");
  assert.ok(clear);
  const originalConfirm = globalThis.confirm;
  globalThis.confirm = () => {
    throw new Error("History clearing must not request confirmation.");
  };
  try {
    clear.dispatch("click");
  } finally {
    if (originalConfirm === undefined) delete globalThis.confirm;
    else globalThis.confirm = originalConfirm;
  }
  assert.equal(cleared, 1);
});

test("Quran catalog view renders provider names as text and omits absent metadata", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const copy = {
    "quran.title": "The Quran",
    "quran.description": "Metadata catalog",
    "quran.tab.surah": "Surahs",
    "quran.tab.juz": "Juzs",
    "quran.tab.revelation": "Revelation order",
    "quran.search.label": "Search",
    "quran.search.placeholder": "Search…",
    "quran.place.label": "Revelation place",
    "quran.place.all": "All",
    "quran.place.makkah": "Makkan",
    "quran.place.madinah": "Madinan",
    "quran.sort.label": "Number order",
    "quran.sort.ascending": "Ascending",
    "quran.sort.descending": "Descending",
    "quran.promoted": "Selected surahs",
    "quran.verses": "{count} verses",
    "quran.revelationOrder": "Revelation order {order}",
    "quran.juz": "Juz {number}",
    "quran.noResults": "No results",
    "quran.empty": "No metadata",
    "quran.loading": "Loading",
    "quran.unavailable": "Unavailable",
    "quran.error": "Error",
    "quran.retry": "Retry"
  };
  const unsafeName = "<img src=x onerror=alert(1)>";

  mountQuranCatalog({
    root,
    chapters: [{ id: 1, name_latin: unsafeName }],
    status: "ready",
    translate: (key, values = {}) =>
      (copy[key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? ""),
    formatNumber: (number) => String(number)
  });

  const item = findByClass(root, "quran-catalog-item");
  assert.ok(item);
  assert.equal(findByClass(item, "quran-catalog-item-title").textContent, unsafeName);
  assert.equal(findByClass(item, "quran-catalog-verses"), null);
});

test("Quran catalog cards use a number-first cover with the source Arabic name", () => {
  const document = createTestDocument();
  const root = document.createElement("main");

  mountQuranCatalog({
    root,
    chapters: [{ id: 2, name_latin: "Al-Baqarah", name_arabic: "البقرة" }],
    status: "ready",
    promotedSurahIds: [],
    translate: (key) => key,
    formatNumber: (number) => String(number)
  });

  const item = findByClass(root, "quran-catalog-item");
  const cover = findByClass(item, "quran-catalog-cover");
  assert.ok(cover);
  const arabicName = findByClass(cover, "quran-catalog-cover-arabic");
  assert.equal(findByClass(cover, "quran-catalog-cover-number").textContent, "02");
  assert.equal(arabicName.textContent, "البقرة");
  assert.equal(arabicName.attributes.dir, "rtl");
  assert.equal(findByClass(item, "quran-catalog-item-title").textContent, "Al-Baqarah");
});

test("Quran catalog search submits verse references only on form submit", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const submissions = [];
  const copy = {
    "quran.title": "The Quran",
    "quran.description": "Metadata catalog",
    "quran.tab.surah": "Surahs",
    "quran.tab.juz": "Juzs",
    "quran.tab.revelation": "Revelation order",
    "quran.search.label": "Search",
    "quran.search.placeholder": "Search…",
    "quran.search.submit": "Search",
    "quran.place.label": "Place",
    "quran.place.all": "All",
    "quran.place.makkah": "Makkan",
    "quran.place.madinah": "Madinan",
    "quran.sort.label": "Order",
    "quran.sort.ascending": "Ascending",
    "quran.sort.descending": "Descending",
    "quran.promoted": "Selected surahs",
    "quran.verses": "{count} verses",
    "quran.revelationOrder": "Revelation order {order}",
    "quran.openSurah": "Read surah",
    "quran.noResults": "No results",
    "quran.empty": "No metadata",
    "quran.loading": "Loading",
    "quran.unavailable": "Unavailable",
    "quran.error": "Error",
    "quran.retry": "Retry"
  };

  mountQuranCatalog({
    root,
    chapters: [{ id: 2, name_latin: "Synthetic Two", verses_count: 286 }],
    status: "ready",
    translate: (key, values = {}) =>
      (copy[key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? ""),
    formatNumber: (number) => String(number),
    onSearchSubmit: (query) => submissions.push(query)
  });

  const input = findByClass(root, "quran-catalog-search");
  input.value = "2:2";
  input.dispatch("input");
  assert.deepEqual(submissions, []);

  input.value = "2:255";
  input.dispatch("input");
  let prevented = false;
  findByClass(root, "quran-catalog-search-form").dispatch("submit", {
    preventDefault() {
      prevented = true;
    }
  });
  assert.equal(prevented, true);
  assert.deepEqual(submissions, ["2:255"]);
});

test("Quran catalog promoted entries can target a verified verse reference", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const copy = {
    "quran.title": "The Quran",
    "quran.description": "Metadata catalog",
    "quran.tab.surah": "Surahs",
    "quran.tab.juz": "Juzs",
    "quran.tab.revelation": "Revelation order",
    "quran.search.label": "Search",
    "quran.search.placeholder": "Search…",
    "quran.place.label": "Place",
    "quran.place.all": "All",
    "quran.place.makkah": "Makkan",
    "quran.place.madinah": "Madinan",
    "quran.sort.label": "Order",
    "quran.sort.ascending": "Ascending",
    "quran.sort.descending": "Descending",
    "quran.promoted": "Selected surahs",
    "quran.verses": "{count} verses",
    "quran.revelationOrder": "Revelation order {order}",
    "quran.openSurah": "Read surah",
    "quran.noResults": "No results",
    "quran.empty": "No metadata",
    "quran.loading": "Loading",
    "quran.unavailable": "Unavailable",
    "quran.error": "Error",
    "quran.retry": "Retry"
  };

  mountQuranCatalog({
    root,
    chapters: [
      { id: 2, name_latin: "Synthetic Kursi", verses_count: 286 },
      { id: 36, name_latin: "Synthetic Yasin", verses_count: 83 }
    ],
    status: "ready",
    promotedSurahIds: [2, 36],
    promotedAyahBySurah: { 2: 255 },
    translate: (key, values = {}) =>
      (copy[key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? ""),
    formatNumber: (number) => String(number)
  });

  const promoted = findByClass(root, "quran-catalog-promoted");
  assert.ok(promoted);
  const items = promoted.children[1].children;
  assert.equal(items.length, 2);
  assert.equal(findByClass(items[0], "quran-catalog-open").attributes.href, "/quran/mushaf?page=2&mode=mushaf");
  assert.equal(findByClass(items[0], "quran-catalog-ayah").textContent, "2:255");
  assert.equal(findByClass(items[1], "quran-catalog-open").attributes.href, "/quran/mushaf?page=440&mode=mushaf");
  assert.equal(findByClass(items[1], "quran-catalog-ayah"), null);
});

function collectByClass(root, className, out = []) {
  if (root.className?.split(/\s+/u).includes(className)) out.push(root);
  for (const child of root.children || []) collectByClass(child, className, out);
  return out;
}

test("Quran catalog juz entries link to the provider-backed juz overview", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const copy = {
    "quran.title": "The Quran",
    "quran.description": "Metadata catalog",
    "quran.tab.surah": "Surahs",
    "quran.tab.juz": "Juzs",
    "quran.tab.revelation": "Revelation order",
    "quran.search.label": "Search",
    "quran.search.placeholder": "Search…",
    "quran.place.label": "Place",
    "quran.place.all": "All",
    "quran.place.makkah": "Makkan",
    "quran.place.madinah": "Madinan",
    "quran.sort.label": "Order",
    "quran.sort.ascending": "Ascending",
    "quran.sort.descending": "Descending",
    "quran.promoted": "Selected surahs",
    "quran.verses": "{count} verses",
    "quran.revelationOrder": "Revelation order {order}",
    "quran.openSurah": "Read surah",
    "quran.openJuz": "Read juz",
    "quran.noResults": "No results",
    "quran.empty": "No metadata",
    "quran.loading": "Loading",
    "quran.unavailable": "Unavailable",
    "quran.error": "Error",
    "quran.retry": "Retry"
  };

  mountQuranCatalog({
    root,
    juzs: [
      {
        juz_number: 1,
        verse_mapping: { 1: "1-7", 2: "1-141" },
        verses_count: 148
      }
    ],
    status: "ready",
    tab: "juz",
    translate: (key, values = {}) =>
      (copy[key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? ""),
    formatNumber: (number) => String(number)
  });

  const items = collectByClass(root, "quran-catalog-item");
  assert.equal(items.length, 1);
  // Juz entries open the scanned Mushaf at the first page of the Juz.
  const link = collectByClass(items[0], "quran-catalog-open")[0];
  assert.ok(link);
  assert.equal(link.attributes.href, "/quran/mushaf?page=1&mode=mushaf");
  // The juz metadata stays visible.
  assert.equal(findByClass(items[0], "quran-catalog-juz-range").textContent, "1:1-7 · 2:1-141");
});

test("Quran catalog saved-only filter updates results after an item is unsaved", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  let saved = true;

  mountQuranCatalog({
    root,
    chapters: [
      { id: 2, name_latin: "Al-Baqarah" },
      { id: 3, name_latin: "Aal-i-Imraan" }
    ],
    status: "ready",
    promotedSurahIds: [],
    translate: (key) => ({
      "saved.empty": "Nothing saved yet."
    })[key] ?? key,
    formatNumber: String,
    isSavedItem: (_type, id) => id === "2" && saved,
    onToggleSaved: (_identity, nextSaved) => {
      saved = nextSaved;
      return true;
    }
  });

  const savedToggle = findByClass(root, "quran-catalog-saved-toggle");
  savedToggle.dispatch("click");
  assert.equal(savedToggle.attributes["aria-pressed"], "true");
  assert.deepEqual(
    collectByClass(root, "quran-catalog-item").map((item) => item.attributes["data-surah-id"]),
    ["2"]
  );

  findByClass(root, "quran-catalog-save").dispatch("click");
  assert.equal(saved, false);
  assert.equal(collectByClass(root, "quran-catalog-item").length, 0);
  assert.equal(findByClass(root, "quran-catalog-message").textContent, "Nothing saved yet.");
});

test("Quran catalog reset restores the default catalog filters", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const view = mountQuranCatalog({
    root,
    chapters: [
      { id: 2, name_latin: "Al-Baqarah", revelation_place: "madinah" },
      { id: 3, name_latin: "Aal-i-Imraan", revelation_place: "madinah" }
    ],
    status: "ready",
    tab: "revelation",
    query: "Baqarah",
    revelationPlace: "madinah",
    sortDirection: "desc",
    savedOnly: true,
    promotedSurahIds: [],
    translate: (key) => key,
    formatNumber: String
  });

  findByClass(root, "quran-catalog-reset").dispatch("click");

  assert.deepEqual(view.state, {
    tab: "surah",
    query: "",
    revelationPlace: "all",
    sortDirection: "asc",
    savedOnly: false
  });
  assert.equal(findByClass(root, "quran-catalog-search").value, "");
  assert.equal(findByClass(root, "quran-catalog-saved-toggle").attributes["aria-pressed"], "false");
  assert.equal(collectByClass(root, "quran-catalog-item").length, 2);
});

test("Quran catalog shows an empty-results state when active filters match nothing", () => {
  const document = createTestDocument();
  const root = document.createElement("main");

  mountQuranCatalog({
    root,
    chapters: [{ id: 2, name_latin: "Al-Baqarah" }],
    status: "ready",
    query: "not-a-surah",
    promotedSurahIds: [],
    translate: (key) => key,
    formatNumber: String
  });

  assert.equal(findByClass(root, "quran-catalog-message").textContent, "quran.noResults");
});
