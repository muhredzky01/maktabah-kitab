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

  // When exact page metadata is provided, Page 1 contains exclusively Al-Fatihah 1-7
  const samplePagesMetadata = [
    { page: 1, startVerse: "1:1", endVerse: "1:7" },
    { page: 2, startVerse: "2:1", endVerse: "2:5" }
  ];
  const p1Refs = getMushafPageRefs(1, chapters, samplePagesMetadata);
  assert.equal(p1Refs.length, 7);
  assert.equal(p1Refs.every((r) => r.surah === 1), true);

  const p2Refs = getMushafPageRefs(2, chapters, samplePagesMetadata);
  assert.equal(p2Refs.length, 5);
  assert.equal(p2Refs.every((r) => r.surah === 2), true);
});

test("Section 6 Quran reader gesture mapping adheres strictly to Master PRD", async () => {
  const mushafViewCode = await readFile(
    new URL("../src/quran/mushafView.js", import.meta.url),
    "utf8"
  );

  // Swipe left (negative deltaX) must trigger Previous page (-1)
  assert.match(
    mushafViewCode,
    /deltaX\s*<\s*-threshold[\s\S]*?commitPageTurn\(-1,\s*deltaX\)/u,
    "Swipe left must navigate to previous page per PRD Section 6"
  );

  // Swipe right (positive deltaX) must trigger Next page (1)
  assert.match(
    mushafViewCode,
    /deltaX\s*>\s*threshold[\s\S]*?commitPageTurn\(1,\s*deltaX\)/u,
    "Swipe right must navigate to next page per PRD Section 6"
  );

  // Keyboard navigation: ArrowLeft -> goPrev, ArrowRight -> goNext
  assert.match(
    mushafViewCode,
    /event\.key\s*===\s*"ArrowLeft"[\s\S]*?goPrev\(\)/u,
    "ArrowLeft must go to previous page per PRD Section 6"
  );
  assert.match(
    mushafViewCode,
    /event\.key\s*===\s*"ArrowRight"[\s\S]*?goNext\(\)/u,
    "ArrowRight must go to next page per PRD Section 6"
  );

  // Hotspot buttons: navLeft -> goPrev, navRight -> goNext
  assert.match(
    mushafViewCode,
    /navLeft\.addEventListener\("click",\s*goPrev\)/u,
    "navLeft must trigger goPrev per PRD Section 6"
  );
  assert.match(
    mushafViewCode,
    /navRight\.addEventListener\("click",\s*goNext\)/u,
    "navRight must trigger goNext per PRD Section 6"
  );
});
