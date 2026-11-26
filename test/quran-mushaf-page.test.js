import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  MUSHAF_PAGE_COUNT,
  clampMushafPage,
  getMushafJuzPage,
  getMushafSurahPage,
  getMushafPageRefs
} from "../src/quran/mushafPage.js";

const chapters = [
  { id: 1, verses_count: 7 },
  { id: 2, verses_count: 286 }
];

test("604 mushaf pages cover exactly 6236 verses", async () => {
  assert.equal(MUSHAF_PAGE_COUNT, 604);
  const fullChapters = JSON.parse(await readFile(
    new URL("../public/data/quran/v1/chapters.json", import.meta.url),
    "utf8"
  ));
  const verseTotal = fullChapters.reduce(
    (sum, chapter) => sum + chapter.verses_count,
    0
  );
  assert.equal(verseTotal, 6236);

  assert.equal(clampMushafPage(0), 1);
  assert.equal(clampMushafPage(605), 604);
  assert.equal(getMushafPageRefs(1, chapters).length > 0, true);
  assert.equal(getMushafPageRefs(604, fullChapters).length > 0, true);
  assert.equal(getMushafSurahPage(fullChapters, 1), 1);
  assert.equal(getMushafJuzPage(1), 1);
  assert.equal(getMushafJuzPage(30), 582);
});
