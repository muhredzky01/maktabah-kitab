const EXPLICIT_REFERENCE =
  /(?:surah|surat|s[uû]re|سورة)\s*[:#]?\s*(\d{1,3})\s*(?:[,;]\s*|\s+)(?:ayat|ayah|ayet|آية|آيات)\s*[:#]?\s*(\d{1,3})(?:\s*(?:[-–—]|to|ile)\s*(\d{1,3}))?/giu;

export class TafsirReferenceError extends Error {
  constructor(message) {
    super(message);
    this.name = "TafsirReferenceError";
    this.code = "TAFSIR_REFERENCE_INVALID";
  }
}

export function parseTafsirReferences(pageText, sourceId, provenance = {}) {
  if (typeof pageText !== "string") {
    throw new TypeError("Teks halaman tafsir harus berupa string.");
  }

  const expression = new RegExp(EXPLICIT_REFERENCE.source, EXPLICIT_REFERENCE.flags);
  const matches = [...pageText.matchAll(expression)];
  if (!matches.length) return [];
  if (typeof sourceId !== "string" || !sourceId.trim() ||
      !Number.isInteger(provenance.volume) || provenance.volume < 1 ||
      !Number.isInteger(provenance.page) || provenance.page < 1) {
    throw new TafsirReferenceError("Rujukan tafsir memerlukan sumber, jilid, dan halaman.");
  }

  const unique = new Map();
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const surah = Number(match[1]);
    const ayahStart = Number(match[2]);
    const ayahEnd = match[3] ? Number(match[3]) : ayahStart;
    if (surah < 1 || surah > 114 || ayahStart < 1 ||
        ayahEnd < ayahStart || ayahEnd > 286) {
      throw new TafsirReferenceError(
        `Rujukan ayat tidak valid: ${surah}:${ayahStart}-${ayahEnd}.`
      );
    }

    const nextStart = matches[index + 1]?.index ?? pageText.length;
    const text = pageText.slice(match.index, nextStart);
    const segment = {
      sourceId,
      surah,
      ayahStart,
      ayahEnd,
      text,
      volume: provenance.volume,
      page: provenance.page
    };
    const key = [
      sourceId,
      provenance.volume,
      provenance.page,
      surah,
      ayahStart,
      ayahEnd,
      text.trimEnd()
    ].join("\u0000");
    if (!unique.has(key)) unique.set(key, segment);
  }

  return [...unique.values()];
}
