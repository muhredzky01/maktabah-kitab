import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { mountQuranBookmarks } from "../src/quran/bookmarksView.js";
import { mountQuranCompare } from "../src/quran/compareView.js";
import { parseQuranRoute } from "../src/quran/domain.js";
import { getJuzSurahEntries, mountQuranJuz } from "../src/quran/juzView.js";
import {
  changeReaderPreference,
  findJuzForSurah,
  formatAyahCopyText,
  getReaderPreferences
} from "../src/quran/reader.js";
import { mountQuranSearch } from "../src/quran/searchView.js";
import { createQuranStore, QURAN_STORAGE_KEYS } from "../src/quran/storage.js";

function createTestDocument() {
  function createElement(tagName) {
    const listeners = {};
    const element = {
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
        listeners[type]?.({ target: this, preventDefault() {}, ...event });
      },
      remove() {
        this.removed = true;
      }
    };
    return element;
  }

  const document = {
    createElement,
    createTextNode(text) {
      return { textContent: text };
    }
  };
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

function collectByClass(root, className) {
  const out = [];
  (function walk(node) {
    if (node.className?.split(/\s+/u).includes(className)) out.push(node);
    for (const child of node.children || []) walk(child);
  })(root);
  return out;
}

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

const copy = {
  "quran.bookmarks.title": "Bookmarked verses",
  "quran.bookmarks.description": "Only references are stored",
  "quran.bookmarks.empty": "No bookmarks yet",
  "quran.bookmarks.surah": "Surah {number}",
  "quran.bookmarks.remove": "Remove",
  "quran.bookmarks.removeAria": "Remove {verseKey}",
  "quran.bookmarks.labelPlaceholder": "Label",
  "quran.bookmarks.labelAria": "Label for {verseKey}",
  "quran.target.title": "Daily target",
  "quran.target.progress": "{done} of {target} verses",
  "quran.reader.back": "Back",
  "quran.juz.title": "Juz {number}",
  "quran.juz.fallbackTitle": "Juz",
  "quran.juz.description": "Metadata ranges",
  "quran.juz.range": "Surah {surah}: {range}",
  "quran.juz.empty": "No juz metadata",
  "quran.openSurah": "Read",
  "quran.search.title": "Quran search",
  "quran.search.description": "Search references",
  "quran.search.label": "Search",
  "quran.search.placeholder": "Search…",
  "quran.search.submit": "Search",
  "quran.search.contentLabel": "Verse text or reference",
  "quran.search.contentPlaceholder": "Enter text or reference…",
  "quran.search.prompt": "Enter text to search",
  "quran.search.loading": "Searching…",
  "quran.search.error": "Search failed",
  "quran.search.results": "{count} verses found",
  "quran.search.noResults": "No verses found",
  "quran.search.retry": "Try again",
  "quran.search.reference": "Reference {reference}",
  "quran.search.referenceAction": "Open",
  "quran.compare.title": "Compare verses",
  "quran.compare.description": "Two pinned verses",
  "quran.compare.missing": "Verse unavailable",
  "quran.compare.hint": "Pin verses",
  "quran.compare.surah": "Surah {number}",
  "quran.compare.removePin": "Remove pin"
};

function translate(key, values = {}) {
  return (copy[key] ?? key).replace(/\{(\w+)\}/gu, (_, name) => values[name] ?? "");
}

const chapters = [
  { id: 1, name_latin: "Al-Fatihah", name_arabic: "الفاتحة" },
  { id: 2, name_latin: "Al-Baqarah", name_arabic: "البقرة" },
  { id: 3, name_latin: "Ali 'Imran", name_arabic: "آل عمران" }
];

test("reader preferences cover reading modes and ignore retired audio settings", () => {
  assert.equal(getReaderPreferences({ mode: "translation" }).mode, "translation");
  assert.equal(getReaderPreferences({ mode: "translation" }).showTranslation, true);
  assert.equal(getReaderPreferences({ mode: "unknown" }).mode, "verse");
  assert.deepEqual(getReaderPreferences({
    autoScroll: true,
    speed: 1.5,
    repeat: "single",
    reciterId: 7
  }), {
    arabSize: "M",
    transSize: "M",
    showTranslation: true,
    mode: "verse"
  });

  const arabic = changeReaderPreference(getReaderPreferences({}), "mode", "arabic");
  assert.equal(arabic.mode, "arabic");
  assert.equal(arabic.showTranslation, false);

  assert.deepEqual(changeReaderPreference(arabic, "speed", 1.5), arabic);
});

test("copy text only ever uses text already provided for the verse", () => {
  const verse = {
    key: "2:255",
    chapterId: 2,
    ayah: 255,
    arabic: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ",
    translations: [{ text: "Allah, tidak ada tuhan selain Dia." }]
  };
  const chapter = { id: 2, name_latin: "Al-Baqarah" };

  assert.equal(formatAyahCopyText(verse, chapter, "arabic"), verse.arabic);
  assert.equal(
    formatAyahCopyText(verse, chapter, "translation"),
    `Allah, tidak ada tuhan selain Dia.\n\nQS. Al-Baqarah 2:255`
  );
  assert.match(formatAyahCopyText(verse, chapter, "full"), /QS\. Al-Baqarah 2:255/u);
  assert.equal(formatAyahCopyText({ ...verse, arabic: undefined }, chapter, "full"), "");
  assert.equal(formatAyahCopyText(verse, chapter, "html"), "");
});

test("juz helpers read provider verse mappings verbatim", () => {
  const juzs = [
    { juz_number: 1, verse_mapping: { 1: "1-7", 2: "1-141" } },
    { juz_number: 2, verse_mapping: { 2: "142-252" } }
  ];
  assert.deepEqual(findJuzForSurah(juzs, 2), { number: 1, range: "1-141" });
  assert.equal(findJuzForSurah(juzs, 3), null);
  assert.equal(findJuzForSurah(null, 2), null);

  const entries = getJuzSurahEntries(juzs[0], chapters);
  assert.deepEqual(entries.map((entry) => entry.id), [1, 2]);
  assert.equal(entries[1].range, "1-141");
  assert.equal(entries[1].startAyah, 1);
  assert.equal(entries[1].name, "Al-Baqarah");
});

test("guest storage keeps local notes, pins, history and the daily target", () => {
  const storage = createMemoryStorage();
  const store = createQuranStore({ getStorage: () => storage, onStorageError() {} });

  store.saveNote("2:255", "  Ayat Kursi  ");
  assert.equal(store.getNote("2:255"), "Ayat Kursi");
  assert.equal(store.getNote("2:1"), "");
  assert.throws(() => store.saveNote("2:1", "x".repeat(2_001)), /terlalu panjang/u);

  assert.equal(store.togglePin("2:255"), true);
  assert.equal(store.isPinned("2:255"), true);
  assert.deepEqual(store.readPinned(), ["2:255"]);
  assert.equal(store.togglePin("2:255"), false);
  assert.throws(() => store.togglePin("bad"), /tidak valid/u);

  assert.equal(store.addSearchHistory("  Al-Baqarah "), true);
  assert.equal(store.addSearchHistory("Al-Baqarah"), true);
  assert.equal(store.addSearchHistory("   "), false);
  assert.deepEqual(store.readSearchHistory().map((entry) => entry.q), ["Al-Baqarah"]);
  assert.equal(store.clearSearchHistory(), true);
  assert.deepEqual(store.readSearchHistory(), []);

  assert.equal(store.writeTarget(10), true);
  assert.deepEqual(store.readTarget(), { dailyVerses: 10 });
  assert.throws(() => store.writeTarget(0), /tidak valid/u);
  assert.deepEqual(store.addProgress(5), {
    date: new Date().toISOString().slice(0, 10),
    verses: 5
  });
  assert.equal(store.readProgress().verses, 5);

  assert.equal(store.addBookmark("3:7", { label: "  Doa  " }), true);
  const bookmark = store.readBookmarks().find((item) => item.key === "3:7");
  assert.equal(bookmark.label, "Doa");
  store.renameBookmark("3:7", "Tafsir");
  assert.equal(store.readBookmarks().find((item) => item.key === "3:7").label, "Tafsir");
  // Persisted data stays namespaced and never includes verse text.
  const raw = storage.getItem(QURAN_STORAGE_KEYS.bookmarks);
  assert.ok(raw.includes("3:7"));
  assert.equal(raw.includes("Allah"), false);
});

test("guest storage rejects malformed local extensions without throwing", () => {
  const storage = createMemoryStorage();
  storage.setItem(QURAN_STORAGE_KEYS.notes, JSON.stringify({ "2:1": "ok", bad: "x" }));
  storage.setItem(QURAN_STORAGE_KEYS.pins, JSON.stringify(["2:1", "nope", 5]));
  storage.setItem(QURAN_STORAGE_KEYS.searchHistory, JSON.stringify([
    { q: "yasin", ts: "t" },
    { q: "", ts: "t" },
    { q: "x".repeat(200), ts: "t" }
  ]));
  storage.setItem(QURAN_STORAGE_KEYS.target, JSON.stringify({ dailyVerses: -1 }));

  const errors = [];
  const store = createQuranStore({
    getStorage: () => storage,
    onStorageError: (error) => errors.push(error.message)
  });

  assert.deepEqual(store.readNotes(), { "2:1": "ok" });
  assert.deepEqual(store.readPinned(), ["2:1"]);
  assert.deepEqual(store.readSearchHistory().map((entry) => entry.q), ["yasin"]);
  assert.equal(store.readTarget(), null);
  // Invalid target data is reported; per-entry filtering is silent by design.
  assert.ok(errors.length >= 1);
});

test("bookmarks view lists stored references, links to the reader and never renders verse text", async () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const removed = [];
  const renamed = [];
  const targets = [];

  mountQuranBookmarks({
    root,
    chapters,
    bookmarks: [
      { key: "2:255", ts: "t", label: "Ayat Kursi" },
      { key: "3:7", ts: "t" }
    ],
    target: { dailyVerses: 10 },
    progress: { verses: 4 },
    pinnedKeys: ["2:255", "3:7", "bad"],
    translate,
    formatNumber: String,
    onRemove: (key) => removed.push(key),
    onRename: (key, label) => renamed.push([key, label]),
    onSetTarget: (value) => targets.push(value),
    loadSnippet: async (key) => (key === "2:255" ? "Snippet from API" : "")
  });
  await new Promise((resolve) => setImmediate(resolve));

  const links = collectByClass(root, "quran-bookmark-link");
  assert.equal(links.length, 2);
  assert.equal(links[0].attributes.href, "/quran/surah/2/255");
  assert.equal(links[0].textContent, "Al-Baqarah · 2:255");
  assert.equal(findByClass(root, "quran-target-progress").textContent, "4 of 10 verses");
  assert.equal(findByClass(root, "quran-bookmark-snippet").textContent, "Snippet from API");
  assert.equal(
    findByClass(root, "quran-bookmarks-compare-link")?.attributes.href,
    "/quran/compare?a=2%3A255&b=3%3A7"
  );

  const label = findByClass(root, "quran-bookmark-label");
  label.value = "Baru";
  label.dispatch("change");
  assert.deepEqual(renamed, [["2:255", "Baru"]]);

  const targetInput = findByClass(root, "quran-target-input");
  assert.equal(targetInput.value, "10");
  targetInput.value = "25";
  findByClass(root, "quran-target-form").dispatch("submit");
  assert.deepEqual(targets, [25]);

  collectByClass(root, "quran-bookmark-remove")[0].dispatch("click");
  assert.deepEqual(removed, ["2:255"]);
});

test("bookmarks view reports an honest empty state", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  mountQuranBookmarks({ root, chapters, bookmarks: [], translate, formatNumber: String });
  assert.equal(findByClass(root, "quran-bookmarks-empty").textContent, "No bookmarks yet");
  assert.equal(findByClass(root, "quran-bookmark-item"), null);
  assert.equal(findByClass(root, "quran-bookmarks-compare-link"), null);
});

test("juz view renders provider ranges and links to the first verse", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  mountQuranJuz({
    root,
    juz: { juz_number: 1, verse_mapping: { 1: "1-7", 2: "1-141" } },
    chapters,
    translate,
    formatNumber: String
  });

  assert.equal(findByClass(root, "quran-juz-title").textContent, "Juz 1");
  const links = collectByClass(root, "quran-juz-open");
  assert.equal(links.length, 2);
  assert.equal(links[0].attributes.href, "/quran/surah/1/1");
  assert.equal(links[1].attributes.href, "/quran/surah/2/1");
  assert.ok(findByClass(root, "quran-juz-range").textContent.includes("1-7"));
});

test("juz view keeps an honest empty state when the provider omits mappings", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  mountQuranJuz({ root, juz: null, chapters, translate, formatNumber: String });
  assert.equal(findByClass(root, "quran-juz-title").textContent, "Juz");
  assert.equal(findByClass(root, "quran-juz-empty").textContent, "No juz metadata");
});

test("search view resolves references and reports when no verse matches", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const submitted = [];
  mountQuranSearch({
    root,
    query: "2:255",
    reference: { surah: 2, ayah: 255 },
    translate,
    formatNumber: String,
    onSearchSubmit: (value) => submitted.push(value)
  });

  const link = findByClass(root, "quran-search-reference-link");
  assert.equal(link.attributes.href, "/quran/surah/2/255");
  assert.equal(findByClass(root, "quran-search-message").textContent, "No verses found");

  const form = findByClass(root, "quran-search-form");
  const input = findByClass(root, "quran-search-input");
  input.value = "yasin";
  form.dispatch("submit");
  assert.deepEqual(submitted, ["yasin"]);
});

test("compare view renders two provider verses side by side and can unpin", () => {
  const document = createTestDocument();
  const root = document.createElement("main");
  const removed = [];
  mountQuranCompare({
    root,
    chapters,
    verses: [
      {
        key: "2:255",
        chapterId: 2,
        ayah: 255,
        arabic: "اللَّهُ",
        translations: [{ text: "Allah" }]
      },
      null
    ],
    translate,
    formatNumber: String,
    onRemovePin: (key) => removed.push(key)
  });

  const columns = collectByClass(root, "quran-compare-column");
  assert.equal(columns.length, 2);
  assert.equal(findByClass(root, "quran-compare-arabic").textContent, "اللَّهُ");
  assert.equal(findByClass(root, "quran-compare-empty").textContent, "Verse unavailable");

  findByClass(root, "quran-compare-remove").dispatch("click");
  assert.deepEqual(removed, ["2:255"]);
});

test("compare route requires two distinct readable references", () => {
  assert.deepEqual(parseQuranRoute("/quran/compare?a=2:255&b=3:7"), {
    type: "compare",
    a: "2:255",
    b: "3:7"
  });
  assert.deepEqual(parseQuranRoute("/quran/compare"), {
    type: "compare",
    a: "",
    b: ""
  });
});

test("the Quran module never stores provider verse text and stays a lazy chunk", async () => {
  const storageSource = await readFile(
    new URL("../src/quran/storage.js", import.meta.url),
    "utf8"
  );
  assert.equal(storageSource.includes("text_uthmani"), false);
  assert.equal(storageSource.includes("translations"), false);

  const mainSource = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8"
  );
  assert.match(mainSource, /import\("\.\/quran\/main\.js"\)/u);
  assert.equal(mainSource.includes('rel="preload"'), false);
});

test("Quran Arabic text uses the self-hosted Amiri Quran font from the lazy module only", async () => {
  const css = await readFile(new URL("../src/quran/quran.css", import.meta.url), "utf8");
  assert.match(css, /@font-face\s*\{[\s\S]*?font-family:\s*"Amiri Quran"/u);
  assert.match(css, /url\("\.\/fonts\/amiri-quran-arabic\.woff2"\)/u);
  assert.match(css, /--quran-arabic:\s*"Amiri Quran"/u);
  for (const selector of [
    ".quran-ayah-arabic",
    ".quran-basmalah",
    ".quran-catalog-arabic",
    ".quran-study-arabic",
    ".quran-compare-arabic",
    ".quran-juz-arabic"
  ]) {
    const block = new RegExp(`${selector.replace(/\./gu, "\\.")}\\s*\\{[^}]*font-family:\\s*var\\(--quran-arabic\\)`, "u");
    assert.match(css, block, `${selector} must use the Quran font`);
  }

  const shellCss = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  assert.equal(shellCss.includes("Amiri Quran"), false);

  const license = await readFile(new URL("../src/quran/fonts/OFL.txt", import.meta.url), "utf8");
  assert.match(license, /SIL Open Font License/u);
});
