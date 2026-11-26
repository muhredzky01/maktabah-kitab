export const MUSHAF_PAGE_COUNT = 604;
export const QURAN_AYAH_COUNT = 6236;

export const SURAH_START_PAGES = [
  1, 2, 50, 77, 106, 128, 151, 177, 187, 208,
  221, 235, 249, 255, 262, 267, 282, 293, 305, 312,
  322, 332, 342, 350, 359, 367, 377, 385, 396, 404,
  411, 415, 418, 428, 434, 440, 446, 453, 458, 467,
  477, 483, 489, 496, 499, 502, 507, 511, 515, 518,
  520, 523, 526, 528, 531, 534, 537, 542, 545, 549,
  551, 553, 554, 556, 558, 560, 562, 564, 566, 568,
  570, 572, 574, 575, 577, 578, 580, 582, 583, 585,
  586, 587, 587, 589, 590, 591, 591, 592, 593, 594,
  595, 595, 596, 596, 597, 597, 598, 598, 599, 599,
  600, 600, 601, 601, 601, 602, 602, 602, 603, 603,
  603, 604, 604, 604
];

export const JUZ_START_PAGES = [
  1, 22, 42, 63, 82, 102, 122, 142, 162, 182,
  202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 503, 522, 542, 562, 582
];

export function clampMushafPage(page) {
  const number = Number(page);
  if (!Number.isSafeInteger(number)) return 1;
  return Math.min(MUSHAF_PAGE_COUNT, Math.max(1, number));
}

export function getMushafSurahPage(chapters, surahId) {
  const surah = Number(surahId);
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return 1;
  return SURAH_START_PAGES[surah - 1] ?? 1;
}

export function getMushafJuzPage(juz) {
  const number = Number(juz);
  if (!Number.isInteger(number) || number < 1 || number > 30) return 1;
  return JUZ_START_PAGES[number - 1] ?? 1;
}

export function getMushafPageRefs(page, chapters, pagesMetadata = null) {
  const currentPage = clampMushafPage(page);
  if (!Array.isArray(chapters) || !chapters.length) return [];

  if (Array.isArray(pagesMetadata) && pagesMetadata[currentPage - 1]) {
    const meta = pagesMetadata[currentPage - 1];
    if (meta.startVerse && meta.endVerse) {
      const [startSurah, startAyah] = meta.startVerse.split(":").map(Number);
      const [endSurah, endAyah] = meta.endVerse.split(":").map(Number);
      if (Number.isInteger(startSurah) && Number.isInteger(endSurah)) {
        const refs = [];
        for (let s = startSurah; s <= endSurah; s += 1) {
          const ch = chapters.find((c) => c.id === s);
          const maxAyah = ch?.verses_count ?? 286;
          const aStart = s === startSurah ? startAyah : 1;
          const aEnd = s === endSurah ? endAyah : maxAyah;
          for (let a = aStart; a <= aEnd; a += 1) {
            refs.push({ surah: s, ayah: a });
          }
        }
        if (refs.length > 0) return refs;
      }
    }
  }

  const ayahStart = Math.floor(((currentPage - 1) * QURAN_AYAH_COUNT) / MUSHAF_PAGE_COUNT) + 1;
  const ayahEnd = Math.floor((currentPage * QURAN_AYAH_COUNT) / MUSHAF_PAGE_COUNT);
  const refs = [];
  let globalBefore = 0;

  for (const chapter of chapters) {
    const count = Number.isInteger(chapter.verses_count) ? chapter.verses_count : 0;
    const pageStart = globalBefore + 1;
    const pageEnd = globalBefore + count;
    const overlapStart = Math.max(ayahStart, pageStart);
    const overlapEnd = Math.min(ayahEnd, pageEnd);
    if (overlapStart <= overlapEnd) {
      for (let ayah = overlapStart - globalBefore; ayah <= overlapEnd - globalBefore; ayah += 1) {
        refs.push({ surah: chapter.id, ayah });
      }
    }
    globalBefore = pageEnd;
  }
  return refs;
}
