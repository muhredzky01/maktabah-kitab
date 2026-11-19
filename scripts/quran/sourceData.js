import { createHash } from "node:crypto";

const EXPECTED_SURAH_COUNT = 114;
const EXPECTED_VERSE_COUNT = 6_236;
const COUNT_ANCHORS = Object.freeze({
  1: 7,
  2: 286,
  36: 83,
  67: 30,
  112: 4,
  114: 6
});

export class QuranSourceError extends Error {
  constructor(message) {
    super(message);
    this.name = "QuranSourceError";
    this.code = "QURAN_SOURCE_INVALID";
  }
}

export function parseQuranText(sourceText) {
  if (typeof sourceText !== "string" || !sourceText.length) {
    throw new QuranSourceError("Sumber Al-Qur’an kosong atau bukan teks.");
  }

  const lines = sourceText.replace(/^\uFEFF/u, "").split(/\r\n|\n|\r/u);
  while (lines.at(-1) === "") lines.pop();
  if (!lines.length) throw new QuranSourceError("Sumber Al-Qur’an tidak berisi ayat.");

  const surahs = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fields = line.split("|");
    if (fields.length !== 3 ||
        !/^\d+$/u.test(fields[0]) ||
        !/^\d+$/u.test(fields[1]) ||
        !fields[2].trim()) {
      throw new QuranSourceError(`Format sumber tidak valid pada baris ${index + 1}.`);
    }

    const id = Number(fields[0]);
    const n = Number(fields[1]);
    const current = surahs.at(-1);
    const surah = current?.id === id
      ? current
      : { id, verses: [] };
    if (surah !== current) surahs.push(surah);
    surah.verses.push({ n, ar: fields[2] });
  }

  return {
    surahs,
    sourceSha256: createHash("sha256").update(sourceText, "utf8").digest("hex")
  };
}

export function validateQuranText(dataset) {
  if (!dataset || !Array.isArray(dataset.surahs)) {
    throw new QuranSourceError("Dataset harus berisi daftar surah berurutan.");
  }
  if (dataset.surahs.length !== EXPECTED_SURAH_COUNT) {
    throw new QuranSourceError(
      `Diharapkan ${EXPECTED_SURAH_COUNT} surah; ditemukan ${dataset.surahs.length}.`
    );
  }

  const countsBySurah = {};
  let verseCount = 0;
  for (let index = 0; index < dataset.surahs.length; index += 1) {
    const surah = dataset.surahs[index];
    const expectedId = index + 1;
    if (surah?.id !== expectedId) {
      throw new QuranSourceError(
        `Urutan surah tidak valid pada posisi ${expectedId}; diharapkan surah ${expectedId}.`
      );
    }
    if (!Array.isArray(surah.verses) || !surah.verses.length) {
      throw new QuranSourceError(`Surah ${expectedId} tidak memiliki ayat.`);
    }

    for (let verseIndex = 0; verseIndex < surah.verses.length; verseIndex += 1) {
      const verse = surah.verses[verseIndex];
      const expectedAyah = verseIndex + 1;
      if (verse?.n !== expectedAyah) {
        throw new QuranSourceError(
          `Ayat surah ${expectedId} harus berurutan dari 1; ditemukan ${verse?.n} pada posisi ${expectedAyah}.`
        );
      }
      if (typeof verse.ar !== "string" || !verse.ar.trim()) {
        throw new QuranSourceError(
          `Teks Arab surah ${expectedId} ayat ${expectedAyah} kosong atau tidak valid.`
        );
      }
      if (/[\uFFFD\u0000-\u001F\u007F|]/u.test(verse.ar)) {
        throw new QuranSourceError(
          `Teks Arab surah ${expectedId} ayat ${expectedAyah} mengandung karakter rusak atau kontrol.`
        );
      }
    }

    countsBySurah[expectedId] = surah.verses.length;
    verseCount += surah.verses.length;
  }

  if (verseCount !== EXPECTED_VERSE_COUNT) {
    throw new QuranSourceError(
      `Diharapkan ${EXPECTED_VERSE_COUNT} ayat; ditemukan ${verseCount}.`
    );
  }

  for (const [surahId, expectedCount] of Object.entries(COUNT_ANCHORS)) {
    if (countsBySurah[surahId] !== expectedCount) {
      throw new QuranSourceError(
        `Jumlah ayat surah ${surahId} tidak valid; diharapkan ${expectedCount}, ditemukan ${countsBySurah[surahId]}.`
      );
    }
  }

  return {
    surahCount: dataset.surahs.length,
    verseCount,
    countsBySurah
  };
}

export function validateQuranSources(arabic, translation) {
  const report = validateQuranText(arabic);
  if (!translation || !Array.isArray(translation.surahs)) {
    throw new QuranSourceError("Dataset terjemahan tidak berisi daftar surah.");
  }

  for (let surahIndex = 0; surahIndex < arabic.surahs.length; surahIndex += 1) {
    const arabicSurah = arabic.surahs[surahIndex];
    const translationSurah = translation.surahs[surahIndex];
    if (
      !translationSurah ||
      translationSurah.id !== arabicSurah.id ||
      !Array.isArray(translationSurah.verses)
    ) {
      throw new QuranSourceError(
        `Kunci terjemahan tidak cocok pada surah ${arabicSurah.id} ayat 1.`
      );
    }

    for (let verseIndex = 0; verseIndex < arabicSurah.verses.length; verseIndex += 1) {
      const arabicVerse = arabicSurah.verses[verseIndex];
      const translatedVerse = translationSurah.verses[verseIndex];
      if (
        !translatedVerse ||
        translatedVerse.n !== arabicVerse.n ||
        typeof translatedVerse.tr !== "string" ||
        !translatedVerse.tr.trim()
      ) {
        throw new QuranSourceError(
          `Kunci atau teks terjemahan tidak cocok pada surah ${arabicSurah.id} ayat ${arabicVerse.n}.`
        );
      }
    }
    if (translationSurah.verses.length !== arabicSurah.verses.length) {
      throw new QuranSourceError(
        `Jumlah ayat terjemahan tidak cocok pada surah ${arabicSurah.id}.`
      );
    }
  }

  if (translation.surahs.length !== arabic.surahs.length) {
    throw new QuranSourceError(
      `Jumlah surah terjemahan tidak cocok; diharapkan ${arabic.surahs.length}.`
    );
  }

  return report;
}
