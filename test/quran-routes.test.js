import assert from "node:assert/strict";
import test from "node:test";
import { mountQuran, resolveQuranRoute } from "../src/quran/main.js";
import { normalizeVersePage } from "../src/quran/reader.js";

function createTestDocument() {
  function createElement(tagName) {
    const listeners = {};
    return {
      tagName,
      className: "",
      id: "",
      attributes: {},
      children: [],
      dataset: {},
      hidden: false,
      value: "",
      textContent: "",
      title: "",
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

  const document = {
    createElement,
    createTextNode(text) {
      return { textContent: text };
    },
    querySelector() {
      return null;
    },
    head: {
      append() {}
    }
  };
  return document;
}

function createSavedItemsStorage(items = []) {
  const values = new Map([
    ["maktabah-saved-items-v1", JSON.stringify({ version: 1, items })]
  ]);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

function findByClass(root, className) {
  if (root.className?.split(/\s+/u).includes(className)) return root;
  for (const child of root.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

function findByText(root, text) {
  if (root.textContent === text) return root;
  for (const child of root.children || []) {
    const found = findByText(child, text);
    if (found) return found;
  }
  return null;
}

const copy = {
  "quran.title": "The Quran",
  "quran.description": "Catalog",
  "quran.tab.surah": "Surahs",
  "quran.tab.juz": "Juzs",
  "quran.tab.revelation": "Revelation",
  "quran.search.label": "Search",
  "quran.search.placeholder": "Search…",
  "quran.place.label": "Place",
  "quran.place.all": "All",
  "quran.place.makkah": "Makkan",
  "quran.place.madinah": "Madinan",
  "quran.sort.label": "Order",
  "quran.sort.ascending": "Ascending",
  "quran.sort.descending": "Descending",
  "quran.promoted": "Selected",
  "quran.verses": "{count} verses",
  "quran.revelationOrder": "Order {order}",
  "quran.juz": "Juz {number}",
  "quran.loading": "Loading",
  "quran.unavailable": "Catalog unavailable",
  "quran.error": "Catalog error",
  "quran.empty": "No metadata",
  "quran.noResults": "No results",
  "quran.retry": "Retry",
  "quran.openSurah": "Read",
  "quran.openJuz": "Open",
  "quran.continue.title": "Continue",
  "quran.continue.reference": "Surah {surah}, verse {ayah}",
  "quran.continue.action": "Continue",
  "quran.continue.startTitle": "Start",
  "quran.continue.startDetail": "Start from the beginning",
  "quran.continue.startAction": "Read",
  "quran.reader.title": "Reader",
  "quran.reader.back": "Back",
  "quran.reader.loading": "Loading surah",
  "quran.reader.error": "Surah error",
  "quran.reader.loadMore": "More",
  "quran.reader.previous": "Previous",
  "quran.reader.next": "Next",
  "quran.reader.jump": "Jump",
  "quran.settings.open": "Settings",
  "quran.settings.close": "Close settings",
  "quran.settings.arabSize": "Arabic size",
  "quran.settings.transSize": "Translation size",
  "quran.settings.showTranslation": "Show translation",
  "quran.settings.hideTranslation": "Hide translation",
  "quran.footnote.open": "Footnote {number}",
  "quran.footnote.missing": "Missing",
  "quran.close": "Close",
  "quran.attribution": "Quran text and translation from Tanzil",
  "quran.notFound.title": "Surah not found",
  "quran.notFound.text": "Invalid address",
  "quran.notFound.action": "Open catalog",
  "quran.bookmarks.title": "Bookmarked verses",
  "quran.bookmarks.description": "Only references",
  "quran.bookmarks.empty": "No bookmarks yet",
  "quran.bookmarks.remove": "Remove",
  "quran.search.title": "Quran search",
  "quran.search.description": "Search references",
  "quran.search.contentLabel": "Verse text or reference",
  "quran.search.contentPlaceholder": "Enter text or reference…",
  "quran.search.prompt": "Enter text to search",
  "quran.search.loading": "Searching…",
  "quran.search.error": "Search failed",
  "quran.search.results": "{count} verses found",
  "quran.search.noResults": "No verses found",
  "quran.search.retry": "Try again",
  "quran.juz.title": "Juz {number}",
  "quran.juz.fallbackTitle": "Juz",
  "quran.juz.description": "Metadata ranges",
  "quran.juz.range": "Surah {surah}: {range}",
  "quran.juz.empty": "No metadata",
  "quran.compare.title": "Compare",
  "quran.compare.description": "Two verses",
  "quran.compare.missing": "Missing",
  "quran.compare.hint": "Pin verses",
  "quran.target.title": "Target",
  "quran.target.progress": "{done} of {target}"
};

function createOptions({ pathname, api, data, storeOverrides = {} }) {
  const document = createTestDocument();
  const root = document.createElement("main");
  const writes = [];
  const savedItemsStorage = createSavedItemsStorage();
  const store = {
    readLastRead: () => null,
    readSettings: () => ({}),
    writeLastRead(position) {
      writes.push(position);
    },
    writeSettings() {},
    ...storeOverrides
  };
  return {
    document,
    root,
    writes,
    options: {
      root,
      pathname,
      api,
      data: data ?? {
        async loadChapters() {
          return (await api?.chapters?.())?.chapters ?? [];
        },
        async loadJuzs() {
          return (await api?.juzs?.())?.juzs ?? [];
        },
        async loadVersePage(surah, page) {
          return normalizeVersePage(await api?.verses?.(surah, page), surah);
        }
      },
      store,
      savedItemsStorage,
      translate: (key, values = {}) =>
        (copy[key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? ""),
      formatNumber: (value) => String(value),
      document,
      history: { replaceState() {} }
    }
  };
}

test("Quran route resolution keeps canonical routes, aliases, and invalid paths distinct", () => {
  assert.deepEqual(resolveQuranRoute("/quran"), { type: "catalog" });
  assert.deepEqual(resolveQuranRoute("/quran/surah/2"), {
    type: "reader",
    surah: 2
  });
  assert.deepEqual(resolveQuranRoute("/quran/2/255"), {
    type: "redirect",
    url: "/quran/surah/2/255"
  });
  assert.deepEqual(resolveQuranRoute("/quran/surah/0"), { type: "not-found" });
  assert.deepEqual(resolveQuranRoute("/catalog"), { type: "not-found" });
});

test("tafsir route is independent from verses and defaults to Ibn Kathir", () => {
  assert.deepEqual(resolveQuranRoute("/quran/tafsir"), {
    type: "tafsir",
    state: { sourceId: "ibn-kathir", volume: 1, part: 1, page: 1 }
  });
  assert.deepEqual(resolveQuranRoute(
    "/quran/tafsir?source=tabari&volume=2&part=3&page=12"
  ), {
    type: "tafsir",
    state: { sourceId: "tabari", volume: 2, part: 3, page: 12 }
  });
  assert.deepEqual(
    resolveQuranRoute("/quran/tafsir?source=unknown"),
    { type: "not-found" }
  );
});

test("tafsir route loads its own PDF page and renders OCR text as text", async () => {
  const requested = [];
  const tafsirText = "<img src=x onerror=alert(1)>";
  const { root, options } = createOptions({
    pathname: "/quran/tafsir",
    api: {},
    data: {
      async loadTafsirCatalog(sourceId) {
        requested.push(sourceId);
        return {
          sourceId,
          volumes: [{ volume: 1, parts: [{ part: 1, pageCount: 2, file: "part1.json" }] }]
        };
      },
      async loadTafsirPart(sourceId, volume, part) {
        requested.push(`${sourceId}:${volume}:${part}`);
        return {
          sourceId,
          volume,
          part,
          pages: [{
            pdfPage: 1,
            text: tafsirText,
            method: "ocr",
            confidence: 32,
            quality: "low-confidence"
          }]
        };
      }
    }
  });

  const controller = mountQuran(options);
  await controller.ready;
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(requested, ["ibn-kathir", "ibn-kathir:1:1"]);
  assert.equal(findByClass(root, "quran-tafsir-text")?.textContent, tafsirText);
  assert.equal(findByClass(root, "quran-tafsir-warning")?.textContent, "quran.tafsir.lowConfidence");
  assert.equal(findByClass(root, "quran-reader"), null);
});

test("Quran module renders the provider-unavailable state instead of fabricated metadata", async () => {
  const { root, options } = createOptions({
    pathname: "/quran",
    api: {
      async chapters() {
        throw Object.assign(new Error("missing"), { code: "QURAN_UNAVAILABLE" });
      },
      async juzs() {
        throw Object.assign(new Error("missing"), { code: "QURAN_UNAVAILABLE" });
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(
    findByClass(root, "quran-catalog-message")?.textContent,
    "Catalog unavailable"
  );
});

test("Quran module loads synthetic chapter metadata through the catalog view", async () => {
  const chapters = [{
    id: 1,
    name_latin: "Synthetic One",
    name_arabic: "Synthetic",
    verses_count: 7,
    bismillah_pre: false
  }];
  const { root, options } = createOptions({
    pathname: "/quran",
    api: {
      async chapters() {
        return { chapters };
      },
      async juzs() {
        return { juzs: [{ id: 1, juz_number: 1, verse_mapping: { 1: "1-7" } }] };
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(findByClass(root, "quran-catalog-item-title")?.textContent, "Synthetic One");
  assert.equal(findByClass(root, "quran-catalog-cover-number")?.textContent, "01");
  assert.equal(
    findByClass(root, "quran-catalog-tafsir-link")?.attributes.href,
    "/quran/tafsir"
  );
  assert.equal(
    findByClass(root, "quran-catalog-save")?.attributes["aria-pressed"],
    "false"
  );
  assert.ok(findByClass(root, "quran-continue"));
});

test("Quran catalog reads saved state from the provided storage", async () => {
  const savedItemsStorage = createSavedItemsStorage([
    { type: "quran-surah", id: "1", savedAt: 1 }
  ]);
  const { root, options } = createOptions({
    pathname: "/quran",
    api: {
      async chapters() {
        return {
          chapters: [{
            id: 1,
            name_latin: "Synthetic One",
            name_arabic: "Synthetic",
            verses_count: 7,
            bismillah_pre: false
          }]
        };
      },
      async juzs() {
        return { juzs: [] };
      }
    }
  });
  options.savedItemsStorage = savedItemsStorage;

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(
    findByClass(root, "quran-catalog-save")?.attributes["aria-pressed"],
    "true"
  );
});

test("Quran reader route renders provider Arabic text as text and keeps the reference", async () => {
  const arabic = "<b>Synthetic Arabic</b>";
  const chapters = [{
    id: 2,
    name_latin: "Synthetic Two",
    name_arabic: "Synthetic",
    verses_count: 2,
    bismillah_pre: true
  }];
  const { root, options, writes } = createOptions({
    pathname: "/quran/surah/2",
    api: {
      async chapters() {
        return { chapters };
      },
      async juzs() {
        return { juzs: [] };
      },
      async verses(surah) {
        assert.equal(surah, 2);
        return {
          verses: [{
            chapter_id: 2,
            verse_number: 1,
            verse_key: "2:1",
            text_uthmani: arabic,
            translations: [{ resource_id: 1, resource_name: "Synthetic", text: "Translation" }]
          }]
        };
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.ok(findByClass(root, "quran-reader"));
  const verse = findByClass(root, "quran-ayah");
  assert.ok(verse);
  assert.equal(verse.attributes["data-verse-key"], "2:1");
  assert.ok(findByText(root, arabic));
  assert.equal(writes.length, 0);
});

test("Quran reader avoids a separate basmalah when the first verse already contains it", async () => {
  const basmalah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
  const { root, options } = createOptions({
    pathname: "/quran/surah/2",
    api: {
      async chapters() {
        return { chapters: [{
          id: 2,
          name_latin: "Al-Baqarah",
          verses_count: 1,
          bismillah_pre: true
        }] };
      },
      async juzs() {
        return { juzs: [] };
      },
      async verses(surah) {
        return {
          verses: [{
            chapter_id: surah,
            verse_number: 1,
            verse_key: `${surah}:1`,
            text_uthmani: surah === 1 ? basmalah : `${basmalah} الم`,
            translations: []
          }]
        };
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(findByClass(root, "quran-basmalah"), null);
  assert.equal(findByText(root, `${basmalah} الم`)?.tagName, "p");
});

test("Quran reader route reports missing static data instead of a missing surah", async () => {
  const { root, options } = createOptions({
    pathname: "/quran/surah/2",
    api: {
      async chapters() {
        throw Object.assign(new Error("missing"), { code: "QURAN_DATA_UNAVAILABLE" });
      },
      async juzs() {
        throw Object.assign(new Error("missing"), { code: "QURAN_DATA_UNAVAILABLE" });
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(
    findByClass(root, "quran-reader-status")?.textContent,
    "Catalog unavailable"
  );
  assert.ok(findByClass(root, "quran-reader-retry"));
  assert.equal(findByClass(root, "quran-not-found-title"), null);
});

test("Quran routes render inside a single routed content container", async () => {
  const { root, options } = createOptions({
    pathname: "/quran/surah/2",
    api: {
      async chapters() {
        return { chapters: [{ id: 2, name_latin: "Synthetic Two", verses_count: 1 }] };
      },
      async juzs() {
        return { juzs: [] };
      },
      async verses() {
        return {
          verses: [{
            chapter_id: 2,
            verse_number: 1,
            verse_key: "2:1",
            text_uthmani: "arabic",
            translations: [{ text: "translation" }]
          }]
        };
      }
    }
  });

  const controller = mountQuran(options);
  await controller.ready;

  const content = findByClass(root, "quran-content");
  assert.ok(content);
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0], content);

  controller.navigate("/quran");
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));

  // Navigation reuses the module's routed content container.
  assert.equal(findByClass(root, "quran-content"), content);
  assert.equal(findByClass(root, "quran-module-player"), null);
  assert.equal(root.children.length, 1);
});

test("Quran juz route renders provider mappings and links to the first verse", async () => {
  const { root, options } = createOptions({
    pathname: "/quran/juz/1",
    api: {
      async chapters() {
        return { chapters: [{ id: 2, name_latin: "Synthetic Two" }] };
      },
      async juzs() {
        return {
          juzs: [{ juz_number: 1, verse_mapping: { 1: "1-7", 2: "1-141" } }]
        };
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  const links = [];
  (function walk(node) {
    if (node.className?.split(/\s+/u).includes("quran-juz-open")) links.push(node);
    for (const child of node.children || []) walk(child);
  })(root);
  assert.equal(links.length, 2);
  assert.equal(links[0].attributes.href, "/quran/surah/1/1");
});

test("Quran legacy bookmarks URL redirects to the catalog", () => {
  assert.deepEqual(resolveQuranRoute("/quran/bookmarks"), {
    type: "redirect",
    url: "/quran"
  });
});

test("Quran search route renders local results from both lazy indexes", async () => {
  const requestedLanguages = [];
  const { root, options } = createOptions({
    pathname: "/quran/search?q=allah",
    api: {},
    data: {
      async loadSearchIndex(language) {
        requestedLanguages.push(language);
        return language === "ar"
          ? [{ key: "2:255", surah: 2, ayah: 255, text: "اللَّه" }]
          : [{ key: "2:255", surah: 2, ayah: 255, text: "allah" }];
      },
      async loadVersePage() {
        return [{
          key: "2:255",
          chapterId: 2,
          ayah: 255,
          arabic: "آية أصلية",
          translations: [{ resourceName: "Indonesian", text: "Allah Maha Esa", footNotes: [] }]
        }];
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(requestedLanguages, ["ar", "id"]);
  assert.equal(
    findByClass(root, "quran-search-result-link")?.attributes.href,
    "/quran/surah/2/255"
  );
  assert.equal(findByClass(root, "quran-search-result-arabic")?.textContent, "آية أصلية");
  assert.equal(findByClass(root, "quran-search-input")?.value, "allah");
});

test("Quran compare route renders two provider verses side by side", async () => {
  const versesBySurah = {
    2: [{
      chapter_id: 2,
      verse_number: 255,
      verse_key: "2:255",
      text_uthmani: "arabic-2-255",
      translations: [{ text: "translation-2-255" }]
    }],
    3: [{
      chapter_id: 3,
      verse_number: 7,
      verse_key: "3:7",
      text_uthmani: "arabic-3-7",
      translations: [{ text: "translation-3-7" }]
    }]
  };
  const { root, options } = createOptions({
    pathname: "/quran/compare?a=2:255&b=3:7",
    api: {
      async chapters() {
        return { chapters: [{ id: 2, name_latin: "Two" }, { id: 3, name_latin: "Three" }] };
      },
      async verses(surah) {
        return { verses: versesBySurah[surah] ?? [] };
      }
    }
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.ok(findByText(root, "arabic-2-255"));
  assert.ok(findByText(root, "arabic-3-7"));
  assert.ok(findByClass(root, "quran-compare-grid"));
});

test("invalid Quran paths render a not-found page with a way back to the catalog", async () => {
  const { root, options } = createOptions({
    pathname: "/quran/surah/115",
    api: {}
  });

  mountQuran(options);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(
    findByClass(root, "quran-not-found-title")?.textContent,
    "Surah not found"
  );
  assert.equal(
    findByClass(root, "quran-not-found-link")?.attributes.href,
    "/quran"
  );
});
