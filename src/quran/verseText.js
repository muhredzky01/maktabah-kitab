const STANDARD_BASMALAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ";
const DIACRITIC_VARIANT_BASMALAH = "بِّسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ";

export function splitSourceBasmalah(verseText, surahId) {
  if (typeof verseText !== "string" || !verseText) {
    throw new TypeError("Teks ayat sumber tidak valid.");
  }
  if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
    throw new RangeError("Nomor surah tidak valid.");
  }
  if (surahId === 1 || surahId === 9) {
    return { prefix: "", body: verseText };
  }

  const expectedPrefix = surahId === 95 || surahId === 97
    ? DIACRITIC_VARIANT_BASMALAH
    : STANDARD_BASMALAH;
  if (!verseText.startsWith(expectedPrefix)) {
    throw new TypeError(
      `Awalan basmalah sumber tidak cocok untuk surah ${surahId}; teks tidak dipisahkan.`
    );
  }

  const result = {
    prefix: verseText.slice(0, expectedPrefix.length),
    body: verseText.slice(expectedPrefix.length)
  };
  if (!result.body || result.prefix + result.body !== verseText) {
    throw new TypeError(`Teks basmalah surah ${surahId} tidak dapat dipisahkan dengan aman.`);
  }
  return result;
}
