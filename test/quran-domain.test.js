import assert from "node:assert/strict";
import test from "node:test";
import {
  findSurahs,
  normalizeSurahQuery,
  parseQuranReference,
  parseQuranRoute
} from "../src/quran/domain.js";

test("Quran references accept surah numbers and surah:ayah keys within valid ranges", () => {
  assert.deepEqual(parseQuranReference("36"), { surah: 36 });
  assert.deepEqual(parseQuranReference("2:255"), { surah: 2, ayah: 255 });
  assert.deepEqual(parseQuranReference("2:255-257"), { surah: 2, ayah: 255, endAyah: 257 });
});

test("Quran references reject malformed values and impossible numeric ranges", () => {
  for (const input of ["", "2:", "2:0", "0:1", "115", "2:287", "2:255:1", "x:2"]) {
    assert.equal(parseQuranReference(input), null, `expected ${input} to be rejected`);
  }
});

test("Quran routes recognize the catalog, canonical reader, aliases, and invalid paths", () => {
  assert.deepEqual(parseQuranRoute("/quran"), { type: "catalog" });
  assert.deepEqual(parseQuranRoute("/quran/mushaf?page=604"), {
    type: "mushaf",
    page: 604
  });
  assert.deepEqual(parseQuranRoute("/quran/search?q=baqarah"), {
    type: "search",
    query: "baqarah"
  });
  assert.deepEqual(parseQuranRoute("/quran/surah/2/255"), {
    type: "reader",
    surah: 2,
    ayah: 255
  });
  assert.deepEqual(parseQuranRoute("/quran/2/255"), {
    type: "redirect",
    url: "/quran/surah/2/255"
  });
  assert.deepEqual(parseQuranRoute("/quran/bookmarks"), {
    type: "redirect",
    url: "/quran"
  });
  assert.deepEqual(parseQuranRoute("/quran/surah/115"), { type: "not-found" });
  assert.deepEqual(parseQuranRoute("/quran/2/0"), { type: "not-found" });
});

test("Quran search normalization equates hyphens, apostrophes, and Arabic diacritics", () => {
  assert.equal(normalizeSurahQuery("Al-Baqarah"), "al baqarah");
  assert.equal(normalizeSurahQuery("al baqarah"), "al baqarah");
  assert.equal(normalizeSurahQuery("Al-Qur'an"), "al quran");
  assert.equal(normalizeSurahQuery("بِسْمِ اللَّهِ"), "بسم الله");
});

test("surah search matches Latin variants, Arabic names, and chapter numbers", () => {
  const chapters = [
    { id: 1, name_arabic: "الْفَاتِحَة", name_latin: "Al-Fatihah", name_id: "Pembukaan" },
    { id: 2, name_arabic: "الْبَقَرَة", name_latin: "Al-Baqarah", name_id: "Sapi Betina" },
    { id: 36, name_arabic: "يس", name_latin: "Ya-Sin", name_id: "Ya Sin" }
  ];

  assert.deepEqual(findSurahs(chapters, "baqarah"), [chapters[1]]);
  assert.deepEqual(findSurahs(chapters, "al baqarah"), [chapters[1]]);
  assert.deepEqual(findSurahs(chapters, "البقرة"), [chapters[1]]);
  assert.deepEqual(findSurahs(chapters, "1"), [chapters[0]]);
  assert.deepEqual(findSurahs(chapters, "yasin"), [chapters[2]]);
  assert.deepEqual(findSurahs(chapters, "yaseen"), [chapters[2]]);
  assert.deepEqual(findSurahs(chapters, "ya-sin"), [chapters[2]]);
  assert.deepEqual(findSurahs(chapters, ""), chapters);
});
