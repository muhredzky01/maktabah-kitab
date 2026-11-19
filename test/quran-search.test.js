import assert from "node:assert/strict";
import test from "node:test";
import {
  buildQuranSearchIndexes,
  normalizeQuranSearchText,
  searchQuranIndex
} from "../src/quran/search.js";

test("normalizesSearchTextWithoutChangingSourceText", () => {
  const arabic = "ٱلْحَمْدُ لِلَّهِ";
  const indonesian = "  CAFÉ\tMaha   Pemurah ";

  assert.equal(normalizeQuranSearchText(arabic, "ar"), "ٱلحمد لله");
  assert.equal(normalizeQuranSearchText("السَّلَامـُ", "ar"), "السلام");
  assert.equal(normalizeQuranSearchText(indonesian, "id"), "cafe maha pemurah");
  assert.equal(arabic, "ٱلْحَمْدُ لِلَّهِ");
  assert.equal(indonesian, "  CAFÉ\tMaha   Pemurah ");
});

test("searchesArabicAndIndonesianIndexes", () => {
  const surahs = [{
    id: 1,
    verses: [
      { n: 1, ar: "بِسْمِ ٱللَّهِ", tr: "Dengan nama Allah" },
      { n: 2, ar: "ٱلْحَمْدُ لِلَّهِ", tr: "Segala puji bagi Allah" }
    ]
  }];
  const indexes = buildQuranSearchIndexes(surahs);

  assert.deepEqual(searchQuranIndex(indexes.ar, "ٱلْحَمْدُ"), [{
    key: "1:2",
    surah: 1,
    ayah: 2,
    text: "ٱلحمد لله"
  }]);
  assert.deepEqual(searchQuranIndex(indexes.id, "PUJI"), [{
    key: "1:2",
    surah: 1,
    ayah: 2,
    text: "segala puji bagi allah"
  }]);
  assert.deepEqual(searchQuranIndex(indexes.id, "Allah", 1), [{
    key: "1:1",
    surah: 1,
    ayah: 1,
    text: "dengan nama allah"
  }]);
});
