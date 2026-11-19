import { createHash } from "node:crypto";

const EXPECTED_SURAH_COUNT = 114;
const EXPECTED_VERSE_COUNT = 6_236;

export class QuranTranslationError extends Error {
  constructor(message) {
    super(message);
    this.name = "QuranTranslationError";
    this.code = "QURAN_TRANSLATION_INVALID";
  }
}

export function parseTranslationText(sourceText) {
  if (typeof sourceText !== "string" || !sourceText.length) {
    throw new QuranTranslationError("Sumber terjemahan kosong atau bukan teks.");
  }

  const lines = sourceText.replace(/^\uFEFF/u, "").split(/\r\n|\n|\r/u);
  const surahs = [];
  const recordLines = [];
  let verseCount = 0;
  let previousSurah = 0;
  let previousAyah = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || /^\s*#/u.test(line)) continue;

    const fields = line.split("|");
    if (
      fields.length !== 3 ||
      !/^\d+$/u.test(fields[0]) ||
      !/^\d+$/u.test(fields[1]) ||
      !fields[2].trim() ||
      /[\uFFFD\u0000-\u001F\u007F]/u.test(fields[2])
    ) {
      throw new QuranTranslationError(
        `Format terjemahan tidak valid pada baris ${index + 1}.`
      );
    }

    const id = Number(fields[0]);
    const n = Number(fields[1]);
    if (!Number.isSafeInteger(id) || !Number.isSafeInteger(n)) {
      throw new QuranTranslationError(
        `Kunci terjemahan tidak valid pada baris ${index + 1}.`
      );
    }
    const startsNextSurah = id === previousSurah + 1 && n === 1;
    const continuesSurah = id === previousSurah && n === previousAyah + 1;
    if (!startsNextSurah && !continuesSurah) {
      throw new QuranTranslationError(
        `Urutan terjemahan tidak valid pada baris ${index + 1}.`
      );
    }

    let surah = surahs.at(-1);
    if (!surah || surah.id !== id) {
      surah = { id, verses: [] };
      surahs.push(surah);
    }
    surah.verses.push({ n, tr: fields[2] });
    recordLines.push(line);
    verseCount += 1;
    previousSurah = id;
    previousAyah = n;
  }

  if (
    surahs.length !== EXPECTED_SURAH_COUNT ||
    surahs.at(-1)?.id !== EXPECTED_SURAH_COUNT ||
    verseCount !== EXPECTED_VERSE_COUNT
  ) {
    throw new QuranTranslationError(
      `Diharapkan 114 surah dan 6.236 ayat terjemahan; ditemukan ${surahs.length} surah dan ${verseCount} ayat.`
    );
  }

  return {
    surahs,
    sourceSha256: createHash("sha256").update(sourceText, "utf8").digest("hex"),
    recordSha256: createHash("sha256").update(recordLines.join("\n"), "utf8").digest("hex")
  };
}
