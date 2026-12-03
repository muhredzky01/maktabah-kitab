const DEFAULT_BASE_PATH = "/data/quran/v1";
const PAGE_SIZE = 20;
const VALID_TAFSIR_SOURCES = new Set(["qurtubi", "tabari", "ibn-kathir"]);
const VALID_TAFSIR_METHODS = new Set(["pdf-text", "ocr", "unavailable"]);
const VALID_DRIVE_FILE_ID = /^[A-Za-z0-9_-]{20,}$/u;

export class QuranDataError extends Error {
  constructor(code, message, { status = 0, retryable = false, cause } = {}) {
    super(message, { cause });
    this.name = "QuranDataError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function invalidData(message) {
  return new QuranDataError("QURAN_DATA_INVALID", message);
}

function requireInteger(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new QuranDataError("QURAN_DATA_INVALID_REQUEST", `${label} tidak valid.`);
  }
  return value;
}

function normalizeBasePath(basePath) {
  if (
    typeof basePath !== "string"
    || !basePath.startsWith("/")
    || basePath.startsWith("//")
    || /[?#\\]/.test(basePath)
    || basePath.split("/").includes("..")
  ) {
    throw new TypeError("Lokasi data Al-Qur’an harus berupa path same-origin.");
  }
  return basePath.replace(/\/+$/, "");
}

function validateChapters(data) {
  if (
    !Array.isArray(data)
    || data.length !== 114
    || data.some((chapter, index) => (
      !isRecord(chapter)
      || chapter.id !== index + 1
      || typeof chapter.name_arabic !== "string"
      || !chapter.name_arabic
      || typeof chapter.name_latin !== "string"
      || !chapter.name_latin
      || typeof chapter.name_english !== "string"
      || !chapter.name_english
      || !Number.isInteger(chapter.verses_count)
      || chapter.verses_count < 1
      || !["makkah", "madinah"].includes(chapter.revelation_place)
      || !Number.isInteger(chapter.revelation_order)
      || chapter.revelation_order < 1
      || typeof chapter.bismillah_pre !== "boolean"
      || chapter.bismillah_pre !== (chapter.id !== 1 && chapter.id !== 9)
    ))
  ) {
    throw invalidData("Metadata surah Al-Qur’an tidak valid.");
  }
  return data;
}

function validateJuzs(data) {
  if (
    !Array.isArray(data)
    || data.length !== 30
    || data.some((juz, index) => (
      !isRecord(juz)
      || juz.juz_number !== index + 1
      || !isRecord(juz.verse_mapping)
      || !Object.keys(juz.verse_mapping).length
      || Object.entries(juz.verse_mapping).some(([surah, range]) => (
        !/^\d+$/.test(surah)
        || Number(surah) < 1
        || Number(surah) > 114
        || typeof range !== "string"
        || !range
      ))
    ))
  ) {
    throw invalidData("Metadata juz Al-Qur’an tidak valid.");
  }
  return data;
}

function validateVerseFile(data, surah) {
  if (
    !isRecord(data)
    || data.id !== surah
    || !Array.isArray(data.verses)
    || data.verses.some((verse, index) => (
      !isRecord(verse)
      || verse.n !== index + 1
      || typeof verse.ar !== "string"
      || !verse.ar
      || typeof verse.tr !== "string"
      || !verse.tr
      || !Array.isArray(verse.fn)
    ))
  ) {
    throw invalidData("Data ayat Al-Qur’an tidak valid.");
  }
  return data.verses;
}

function validateSearchIndex(data) {
  if (
    !Array.isArray(data)
    || data.some((entry) => (
      !isRecord(entry)
      || typeof entry.key !== "string"
      || !Number.isInteger(entry.surah)
      || entry.surah < 1
      || entry.surah > 114
      || !Number.isInteger(entry.ayah)
      || entry.ayah < 1
      || typeof entry.text !== "string"
    ))
  ) {
    throw invalidData("Indeks pencarian Al-Qur’an tidak valid.");
  }
  return data;
}

function validateTafsirCatalog(data, sourceId, root) {
  if (
    !isRecord(data)
    || data.sourceId !== sourceId
    || !Array.isArray(data.volumes)
    || data.volumes.some((volume) => (
      !isRecord(volume)
      || !Number.isInteger(volume.volume)
      || volume.volume < 1
      || !Array.isArray(volume.parts)
      || volume.parts.some((part) => (
        !isRecord(part)
        || !Number.isInteger(part.part)
        || part.part < 1
        || !Number.isInteger(part.pageCount)
        || part.pageCount < 1
        || (part.pdfFile === undefined
          ? typeof part.file !== "string"
          : part.file !== undefined
            || part.pdfFile !== (sourceId === "ibn-kathir"
              ? `tafsir/ibn-kathir/pdfs/v${volume.volume}-part${part.part}.pdf`
              : `tafsir/${sourceId}/pdfs/v${volume.volume}.pdf`))
        || (part.driveFileId !== undefined
          && (
            sourceId !== "tabari"
            || typeof part.driveFileId !== "string"
            || !VALID_DRIVE_FILE_ID.test(part.driveFileId)
          ))
      ))
    ))
  ) {
    throw invalidData("Katalog tafsir tidak valid.");
  }
  return {
    ...data,
    volumes: data.volumes.map((volume) => ({
      ...volume,
      parts: volume.parts.map((part) => ({
        ...part,
        ...(part.pdfFile ? { pdfUrl: `${root}/${part.pdfFile}` } : {}),
        ...(part.driveFileId ? {
          pdfPreviewUrl: `https://drive.google.com/file/d/${part.driveFileId}/preview`,
          pdfDownloadUrl: `https://drive.google.com/uc?export=download&id=${part.driveFileId}`
        } : {})
      }))
    }))
  };
}

function validateTafsirPart(data, sourceId, volume, part) {
  if (
    !isRecord(data)
    || data.sourceId !== sourceId
    || data.volume !== volume
    || data.part !== part
    || !Array.isArray(data.pages)
    || !data.pages.length
  ) {
    throw invalidData("Data halaman tafsir tidak valid.");
  }

  let previousPage = 0;
  for (const page of data.pages) {
    if (
      !isRecord(page)
      || !Number.isInteger(page.pdfPage)
      || page.pdfPage !== previousPage + 1
      || typeof page.text !== "string"
      || !VALID_TAFSIR_METHODS.has(page.method)
      || typeof page.quality !== "string"
      || Object.hasOwn(page, "ayah")
      || (page.method === "ocr" && page.confidence === undefined)
      || (page.method === "unavailable" && page.text !== "")
      || (
        page.confidence !== undefined
        && (!Number.isFinite(page.confidence) || page.confidence < 0 || page.confidence > 100)
      )
    ) {
      throw invalidData("Data halaman tafsir tidak valid.");
    }
    previousPage = page.pdfPage;
  }
  return data;
}

export function createQuranDataClient({
  fetchImpl = globalThis.fetch,
  basePath = DEFAULT_BASE_PATH
} = {}) {
  const root = normalizeBasePath(basePath);
  const requests = new Map();

  function loadJson(relativePath, validate) {
    const path = `${root}/${relativePath}`;
    if (requests.has(path)) return requests.get(path);

    const request = (async () => {
      if (typeof fetchImpl !== "function") {
        throw new QuranDataError(
          "QURAN_DATA_UNAVAILABLE",
          "Data Al-Qur’an tidak dapat dimuat.",
          { retryable: true }
        );
      }

      let response;
      try {
        response = await fetchImpl(path, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        });
      } catch (error) {
        throw new QuranDataError(
          "QURAN_DATA_UNAVAILABLE",
          "Koneksi ke data Al-Qur’an gagal.",
          { retryable: true, cause: error }
        );
      }

      if (!response?.ok) {
        const status = Number.isInteger(response?.status) ? response.status : 0;
        throw new QuranDataError(
          "QURAN_DATA_UNAVAILABLE",
          "Data Al-Qur’an sedang tidak tersedia.",
          { status, retryable: status === 0 || status >= 500 }
        );
      }

      let data;
      try {
        data = await response.json();
      } catch (error) {
        throw new QuranDataError(
          "QURAN_DATA_INVALID",
          "File data Al-Qur’an tidak dapat dibaca.",
          { status: response.status, cause: error }
        );
      }
      return validate(data);
    })();

    requests.set(path, request);
    request.catch(() => requests.delete(path));
    return request;
  }

  function loadSurah(surah) {
    requireInteger(surah, 1, 114, "Nomor surah");
    return loadJson(`surah/${surah}.json`, (data) => validateVerseFile(data, surah));
  }

  return {
    loadManifest() {
      return loadJson("manifest.json", (data) => {
        if (!isRecord(data)) throw invalidData("Manifest data Al-Qur’an tidak valid.");
        return data;
      });
    },
    loadChapters() {
      return loadJson("chapters.json", validateChapters);
    },
    loadJuzs() {
      return loadJson("juzs.json", validateJuzs);
    },
    async loadVersePage(surah, page = 1) {
      requireInteger(surah, 1, 114, "Nomor surah");
      requireInteger(page, 1, 15, "Halaman ayat");
      const verses = await loadSurah(surah);
      return verses.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((verse) => ({
        key: `${surah}:${verse.n}`,
        chapterId: surah,
        ayah: verse.n,
        arabic: verse.ar,
        translations: [{
          resourceName: "Indonesian",
          text: verse.tr,
          footNotes: verse.fn
        }]
      }));
    },
    loadSearchIndex(language) {
      if (language !== "ar" && language !== "id") {
        throw new QuranDataError("QURAN_DATA_INVALID_REQUEST", "Bahasa pencarian tidak valid.");
      }
      return loadJson(`search/${language}.json`, validateSearchIndex);
    },
    loadTafsirCatalog(sourceId) {
      if (!VALID_TAFSIR_SOURCES.has(sourceId)) {
        throw new QuranDataError("QURAN_DATA_INVALID_REQUEST", "Sumber tafsir tidak valid.");
      }
      return loadJson(`tafsir/${sourceId}/catalog.json`, (data) => (
        validateTafsirCatalog(data, sourceId, root)
      ));
    },
    loadTafsirPart(sourceId, volume, part) {
      if (!VALID_TAFSIR_SOURCES.has(sourceId)) {
        throw new QuranDataError("QURAN_DATA_INVALID_REQUEST", "Sumber tafsir tidak valid.");
      }
      requireInteger(volume, 1, Number.MAX_SAFE_INTEGER, "Volume tafsir");
      requireInteger(part, 1, Number.MAX_SAFE_INTEGER, "Bagian tafsir");
      return loadJson(`tafsir/${sourceId}/v${volume}/part${part}.json`, (data) => (
        validateTafsirPart(data, sourceId, volume, part)
      ));
    }
  };
}

