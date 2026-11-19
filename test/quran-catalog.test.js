import assert from "node:assert/strict";
import test from "node:test";
import {
  getQuranCatalogStatus,
  selectQuranCatalog
} from "../src/quran/catalog.js";
import { translationMessages } from "../src/i18n.js";

const chapters = [
  {
    id: 2,
    name_arabic: "البقرة",
    name_latin: "Al-Baqarah",
    name_id: "Sapi Betina",
    verses_count: 286,
    revelation_place: "madinah",
    revelation_order: 87
  },
  {
    id: 1,
    name_arabic: "الفاتحة",
    name_latin: "Al-Fatihah",
    verses_count: 7,
    revelation_place: "makkah",
    revelation_order: 5
  },
  {
    id: 3,
    name_arabic: "آل عمران",
    name_latin: "Ali 'Imran",
    verses_count: 200,
    revelation_place: "madinah",
    revelation_order: 89
  }
];

const juzs = [
  { id: 2, juz_number: 2, verse_mapping: { 2: "142-252" }, verses_count: 111 },
  { id: 1, juz_number: 1, verse_mapping: { 1: "1-7" }, verses_count: 148 }
];

test("Quran catalog controls have copy in all supported locales", () => {
  const keys = [
    "quran.navigation",
    "quran.title",
    "quran.description",
    "quran.tab.surah",
    "quran.tab.juz",
    "quran.tab.revelation",
    "quran.search.label",
    "quran.search.placeholder",
    "quran.place.label",
    "quran.place.all",
    "quran.place.makkah",
    "quran.place.madinah",
    "quran.sort.label",
    "quran.sort.ascending",
    "quran.sort.descending",
    "quran.promoted",
    "quran.verses",
    "quran.revelationOrder",
    "quran.juz",
    "quran.loading",
    "quran.unavailable",
    "quran.error",
    "quran.empty",
    "quran.noResults",
    "quran.retry",
    "quran.saved.save",
    "quran.saved.remove"
  ];

  for (const locale of ["id", "tr", "en", "ar"]) {
    for (const key of keys) {
      assert.equal(typeof translationMessages[locale][key], "string", `${locale}.${key}`);
      assert.ok(translationMessages[locale][key].length, `${locale}.${key}`);
    }
  }
});

test("Quran catalog selects surahs, juzs, and revelation-order views", () => {
  assert.deepEqual(
    selectQuranCatalog({ chapters, juzs, tab: "surah" }).items.map(({ id }) => id),
    [1, 2, 3]
  );
  assert.deepEqual(
    selectQuranCatalog({ chapters, juzs, tab: "juz" }).items.map(({ juz_number }) => juz_number),
    [1, 2]
  );
  assert.deepEqual(
    selectQuranCatalog({ chapters, juzs, tab: "revelation" }).items.map(({ id }) => id),
    [1, 2, 3]
  );
});

test("Quran catalog filters by revelation place and sorts in either direction", () => {
  assert.deepEqual(
    selectQuranCatalog({
      chapters,
      tab: "surah",
      revelationPlace: "makkah",
      sortDirection: "desc"
    }).items.map(({ id }) => id),
    [1]
  );
  assert.deepEqual(
    selectQuranCatalog({
      chapters,
      tab: "revelation",
      sortDirection: "desc"
    }).items.map(({ id }) => id),
    [3, 2, 1]
  );
  assert.deepEqual(
    selectQuranCatalog({ juzs, tab: "juz", sortDirection: "desc" })
      .items.map(({ juz_number }) => juz_number),
    [2, 1]
  );
});

test("Quran catalog searches Arabic and Latin names without changing source metadata", () => {
  const arabicSearch = selectQuranCatalog({ chapters, query: "بَقَرَة" });
  const latinSearch = selectQuranCatalog({ chapters, query: "baqarah" });

  assert.deepEqual(arabicSearch.items.map(({ id }) => id), [2]);
  assert.deepEqual(latinSearch.items.map(({ id }) => id), [2]);
  assert.equal(chapters[0].name_arabic, "البقرة");
});

test("Quran catalog promotes only configured surah IDs and keeps provider order", () => {
  const result = selectQuranCatalog({
    chapters,
    promotedSurahIds: [3, 1, 99]
  });

  assert.deepEqual(result.promotedItems.map(({ id }) => id), [1, 3]);
  assert.deepEqual(result.items.map(({ id }) => id), [1, 2, 3]);
});

test("Quran catalog leaves unavailable metadata absent instead of inventing it", () => {
  const chapter = { id: 1, name_latin: "Al-Fatihah" };

  assert.deepEqual(selectQuranCatalog({ chapters: [chapter] }).items, [chapter]);
});

test("revelation-order catalog excludes chapters without verified order metadata", () => {
  const incompleteChapter = { id: 4, name_latin: "An-Nisa", revelation_order: null };

  assert.deepEqual(
    selectQuranCatalog({
      chapters: [...chapters, incompleteChapter],
      tab: "revelation"
    }).items.map(({ id }) => id),
    [1, 2, 3]
  );
});

test("Quran catalog distinguishes loading, unavailable, error, empty, and ready states", () => {
  assert.equal(getQuranCatalogStatus({ status: "loading" }), "loading");
  assert.equal(
    getQuranCatalogStatus({ status: "error", error: { code: "QURAN_UNAVAILABLE" } }),
    "unavailable"
  );
  assert.equal(getQuranCatalogStatus({ status: "error", error: { code: "QURAN_TIMEOUT" } }), "error");
  assert.equal(getQuranCatalogStatus({ status: "ready", items: [] }), "empty");
  assert.equal(getQuranCatalogStatus({ status: "ready", items: chapters }), "ready");
});
