import assert from "node:assert/strict";
import test from "node:test";
import {
  changeReaderPreference,
  createLastReadRecorder,
  getNextVersePage,
  getReaderPreferences,
  getVerseKey,
  limitInitialVerses,
  mergeVersePages,
  normalizeVerse,
  normalizeVersePage,
  shouldRenderBasmalah,
  shouldShowBasmalah,
  mountQuranReader
} from "../src/quran/reader.js";

function syntheticVerse(ayah, text = `ayah-${ayah}`) {
  return {
    chapter_id: 2,
    verse_number: ayah,
    verse_key: `2:${ayah}`,
    text_uthmani: text,
    translations: [{ resource_id: 1, resource_name: "Synthetic", text: `translation-${ayah}` }]
  };
}

test("the reader keeps provider Arabic text byte-for-byte and stable verse keys", () => {
  const arabic = "بِسْمِ اللَّهِ";
  const verse = normalizeVerse(syntheticVerse(255, arabic), 2);

  assert.equal(verse.arabic, arabic);
  assert.equal(verse.key, "2:255");
  assert.equal(verse.ayah, 255);
  assert.equal(verse.translations[0].text, "translation-255");
});

test("verse keys fall back to chapter and verse numbers without inventing text", () => {
  const verse = normalizeVerse({
    chapter_id: 2,
    verse_number: 3,
    text_uthmani: "text"
  }, 2);

  assert.equal(verse.key, "2:3");
  assert.equal(getVerseKey(2, 3), "2:3");
  assert.equal(getVerseKey(115, 1), null);
  assert.equal(getVerseKey(1, 0), null);
});

test("invalid verses are rejected instead of rendered with missing content", () => {
  assert.equal(normalizeVerse({ verse_number: 1 }, 2), null);
  assert.equal(normalizeVerse({ verse_number: 0, text_uthmani: "x" }, 2), null);
  assert.deepEqual(normalizeVersePage({ verses: [null, {}, syntheticVerse(1)] }, 2)
    .map(({ ayah }) => ayah), [1]);
  assert.deepEqual(normalizeVersePage({ verses: "invalid" }, 2), []);
});

test("the first page keeps 20 verses and later pages merge without duplicates", () => {
  const firstPage = Array.from({ length: 25 }, (_, index) => syntheticVerse(index + 1));
  assert.equal(limitInitialVerses(firstPage).length, 20);

  const initial = normalizeVersePage({ verses: firstPage.slice(0, 20) }, 2);
  const next = normalizeVersePage({ verses: firstPage.slice(18) }, 2);
  const merged = mergeVersePages(initial, next);

  assert.equal(merged.length, 25);
  assert.equal(new Set(merged.map(({ key }) => key)).size, 25);
  assert.equal(merged.at(-1).key, "2:25");
  assert.equal(getNextVersePage(20, 25), 2);
  assert.equal(getNextVersePage(25, 25), null);
  assert.equal(getNextVersePage(286, 286), null);
  assert.equal(getNextVersePage(0, 7), 1);
});

test("Basmalah is a header line except for Al-Fatihah and At-Tawbah", () => {
  assert.equal(shouldShowBasmalah({ id: 2, bismillah_pre: true }), true);
  assert.equal(shouldShowBasmalah({ id: 1, bismillah_pre: true }), false);
  assert.equal(shouldShowBasmalah({ id: 9, bismillah_pre: true }), false);
  assert.equal(shouldShowBasmalah({ id: 2, bismillah_pre: false }), false);
  assert.equal(shouldShowBasmalah(null), false);
});

test("a rendered surah header adds one basmalah only when the first verse lacks it", () => {
  const basmalah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
  for (let id = 2; id <= 114; id += 1) {
    const chapter = { id, bismillah_pre: id !== 9 };
    const firstVerse = {
      chapterId: id,
      ayah: 1,
      arabic: "الم"
    };
    assert.equal(
      shouldRenderBasmalah(chapter, basmalah, [firstVerse]),
      id !== 9,
      `surah ${id}`
    );
  }

  assert.equal(shouldRenderBasmalah({ id: 1, bismillah_pre: true }, basmalah, [
    { chapterId: 1, ayah: 1, arabic: basmalah }
  ]), false);
  assert.equal(shouldRenderBasmalah({ id: 9, bismillah_pre: true }, basmalah, [
    { chapterId: 9, ayah: 1, arabic: "التوبة" }
  ]), false);
  assert.equal(shouldRenderBasmalah({ id: 2, bismillah_pre: true }, basmalah, [
    { chapterId: 2, ayah: 1, arabic: `${basmalah} الم` }
  ]), false);
  assert.equal(shouldRenderBasmalah({ id: 2, bismillah_pre: true }, basmalah, [
    { chapterId: 2, ayah: 21, arabic: "يَا أَيُّهَا النَّاسُ" }
  ]), false);
});

test("reader preferences expose only Arabic and translation text sizes", () => {
  assert.deepEqual(getReaderPreferences({}), {
    arabSize: "M",
    transSize: "M"
  });
  assert.deepEqual(getReaderPreferences({
    arabSize: "XL",
    transSize: "L",
    showTranslation: false,
    mode: "arabic"
  }), {
    arabSize: "XL",
    transSize: "L"
  });
  assert.equal(getReaderPreferences({ arabSize: "XXL" }).arabSize, "M");
  assert.deepEqual(
    changeReaderPreference(getReaderPreferences({}), "arabSize", "XL"),
    { arabSize: "XL", transSize: "M" }
  );
  assert.deepEqual(
    changeReaderPreference(getReaderPreferences({}), "mode", "arabic"),
    { arabSize: "M", transSize: "M" }
  );
});

test("last-read persistence is debounced and keeps only stable references", () => {
  const writes = [];
  let scheduled = null;
  let clears = 0;
  const store = {
    writeLastRead(position) {
      writes.push(position);
    }
  };
  const recorder = createLastReadRecorder({
    store,
    delayMs: 700,
    setTimeoutImpl(callback) {
      scheduled = callback;
      return 1;
    },
    clearTimeoutImpl() {
      clears += 1;
    }
  });

  assert.equal(recorder.record({ surah: 2, ayah: 255 }), true);
  assert.equal(recorder.record({ surah: 2, ayah: 256 }), true);
  assert.equal(writes.length, 0);
  assert.ok(clears >= 1);

  scheduled();
  assert.deepEqual(writes, [{ surah: 2, ayah: 256 }]);
  assert.equal(recorder.hasPending(), false);

  assert.equal(recorder.record({ surah: 115, ayah: 1 }), false);
  assert.equal(recorder.record({ surah: 2, ayah: 0 }), false);
});

test("storage failures do not break reading and are reported once", () => {
  const errors = [];
  const recorder = createLastReadRecorder({
    store: {
      writeLastRead() {
        throw new Error("blocked");
      }
    },
    setTimeoutImpl() {
      return 1;
    },
    clearTimeoutImpl() {},
    onError(error) {
      errors.push(error.message);
    }
  });

  recorder.record({ surah: 1, ayah: 1 });
  assert.equal(recorder.flush(), false);
  assert.deepEqual(errors, ["blocked"]);
});

test("reader omits retired verse actions and keeps page navigation and settings", () => {
  function createElement(tagName) {
    const elListeners = {};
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
      getAttribute(name) {
        return this.attributes[name] ?? null;
      },
      classList: {
        add(...names) {
          const set = new Set((this.className || "").split(/\s+/u).filter(Boolean));
          for (const n of names) set.add(n);
          this.className = [...set].join(" ");
        },
        remove(...names) {
          const set = new Set((this.className || "").split(/\s+/u).filter(Boolean));
          for (const n of names) set.delete(n);
          this.className = [...set].join(" ");
        },
        contains(name) {
          return (this.className || "").split(/\s+/u).includes(name);
        }
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      replaceChildren(...nodes) {
        this.children = nodes;
      },
      addEventListener(type, handler) {
        elListeners[type] = handler;
      },
      dispatch(type, event = {}) {
        elListeners[type]?.({ target: this, ...event });
      }
    };
  }

  const document = {
    createElement,
    createTextNode(text) {
      return { tagName: "#text", textContent: text };
    }
  };
  const root = createElement("div");
  const reader = mountQuranReader({
    root,
    chapter: { id: 2, name_latin: "Al-Baqarah", verses_count: 286 },
    routeAyah: 3,
    verses: Array.from({ length: 21 }, (_, index) => ({
      key: `2:${index + 1}`,
      chapterId: 2,
      ayah: index + 1,
      arabic: index === 0 ? "بِسْمِ اللَّهِ" : `text-${index + 1}`,
      translations: [{ text: `translation-${index + 1}` }]
    })),
    status: "ready"
  });

  assert.ok(reader);

  function collect(node, className, out = []) {
    if (node.className?.split(/\s+/u).includes(className)) out.push(node);
    for (const child of node.children || []) collect(child, className, out);
    return out;
  }
  for (const retiredClass of [
    "quran-study",
    "quran-ayah-menu",
    "quran-ayah-bookmark-button",
    "quran-ayah-pin-button",
    "quran-ayah-copy-arabic",
    "quran-ayah-copy-translation",
    "quran-ayah-copy-full",
    "quran-ayah-share",
    "quran-ayah-note-button"
  ]) {
    assert.equal(collect(root, retiredClass).length, 0, `${retiredClass} is retired`);
  }
  assert.equal(collect(root, "quran-ayah-arabic").length, 20);
  assert.equal(collect(root, "quran-ayah-translation").length, 20);

  const settings = collect(root, "quran-reader-settings")[0];
  const settingsClose = collect(root, "quran-reader-settings-close")[0];
  assert.ok(settingsClose, "mobile settings drawer needs a visible close button");
  const settingsTrigger = collect(root, "quran-reader-settings-toggle")[0];
  settingsTrigger.dispatch("click");
  assert.equal(settings.hidden, false);
  assert.equal(settingsTrigger.getAttribute("aria-expanded"), "true");
  settingsClose.dispatch("click");
  assert.equal(settings.hidden, true);
  assert.equal(settingsTrigger.getAttribute("aria-expanded"), "false");
  assert.equal(collect(root, "quran-reader-mode").length, 0);
  assert.equal(collect(root, "quran-reader-translation-toggle").length, 0);
  assert.equal(collect(root, "quran-size-stepper").length, 2);

  const readingStart = collect(root, "quran-reader-start")[0];
  const previousVerse = collect(root, "quran-reader-prev-verse")[0];
  const pageNext = collect(root, "quran-reader-page-next")[0];
  let firstVerse = collect(root, "quran-ayah")[0];
  assert.equal(readingStart.textContent, "quran.reader.start");
  assert.equal(readingStart.getAttribute("href"), "/quran/surah/2/1");
  assert.equal(previousVerse.getAttribute("href"), "/quran/surah/2/2");
  pageNext.dispatch("click");
  firstVerse = collect(root, "quran-ayah")[0];
  assert.equal(firstVerse.getAttribute("data-verse-key"), "2:21");
  assert.equal(previousVerse.getAttribute("href"), "/quran/surah/2/20");

  const pageNav = collect(root, "quran-reader-page-nav")[0];
  const pagePrevious = collect(root, "quran-reader-page-previous")[0];
  assert.ok(pageNav, "reader needs explicit page navigation");
  assert.ok(pagePrevious);
  assert.ok(pageNext);
});