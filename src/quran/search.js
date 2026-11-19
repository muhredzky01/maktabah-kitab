const ARABIC_MARKS = /\p{M}/gu;
const ARABIC_SCRIPT = /\p{Script=Arabic}/u;

export function normalizeQuranSearchText(text, language) {
  if (typeof text !== "string") {
    throw new TypeError("Teks pencarian Al-Qur’an harus berupa string.");
  }
  if (language !== "ar" && language !== "id") {
    throw new RangeError(`Bahasa pencarian Al-Qur’an tidak didukung: ${language}.`);
  }

  let normalized = text.normalize("NFD").replace(ARABIC_MARKS, "").replace(/\u0640/gu, "");
  if (language === "id") normalized = normalized.toLowerCase();
  return normalized.replace(/\s+/gu, " ").trim();
}

export function buildQuranSearchIndexes(surahs) {
  if (!Array.isArray(surahs)) {
    throw new TypeError("Daftar surah untuk indeks pencarian harus berupa array.");
  }

  const indexes = { ar: [], id: [] };
  for (const surah of surahs) {
    if (!Number.isInteger(surah?.id) || !Array.isArray(surah.verses)) {
      throw new TypeError("Data surah untuk indeks pencarian tidak valid.");
    }

    for (const verse of surah.verses) {
      if (!Number.isInteger(verse?.n) || typeof verse.ar !== "string" || typeof verse.tr !== "string") {
        throw new TypeError(`Data ayat ${surah.id} untuk indeks pencarian tidak valid.`);
      }
      const entry = {
        key: `${surah.id}:${verse.n}`,
        surah: surah.id,
        ayah: verse.n
      };
      indexes.ar.push({
        ...entry,
        text: normalizeQuranSearchText(verse.ar, "ar")
      });
      indexes.id.push({
        ...entry,
        text: normalizeQuranSearchText(verse.tr, "id")
      });
    }
  }

  return indexes;
}

export function searchQuranIndex(index, query, limit = 50) {
  if (!Array.isArray(index)) {
    throw new TypeError("Indeks pencarian Al-Qur’an harus berupa array.");
  }
  if (typeof query !== "string") {
    throw new TypeError("Kueri pencarian Al-Qur’an harus berupa string.");
  }
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError("Batas hasil pencarian harus berupa bilangan bulat nonnegatif.");
  }
  if (limit === 0 || !index.length) return [];

  const sampleText = index.find((entry) => typeof entry?.text === "string")?.text ?? "";
  const language = ARABIC_SCRIPT.test(sampleText) ? "ar" : "id";
  const normalizedQuery = normalizeQuranSearchText(query, language);
  if (!normalizedQuery) return [];

  return index
    .filter((entry) => typeof entry?.text === "string" && entry.text.includes(normalizedQuery))
    .slice(0, limit);
}
