import { createHash } from "node:crypto";
import { buildQuranSearchIndexes } from "../../src/quran/search.js";
import { validateQuranSources } from "./sourceData.js";

const SOURCES = ["qurtubi", "tabari", "ibn-kathir"];
const METHODS = ["pdf-text", "ocr", "unavailable", "pdf"];
const QUALITIES = ["readable", "low-confidence", "unavailable", "pdf"];
const BUILDER_VERSION = "1.0.0";

function serialize(value) {
  return JSON.stringify(value);
}

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function addFile(files, path, value) {
  files[path] = serialize(value);
}

function validateTafsirParts(parts) {
  if (!Array.isArray(parts) || parts.length === 0) {
    throw new Error("Complete tafsir inventory is required.");
  }

  const seenParts = new Set();
  const seenSources = new Set();
  for (const part of parts) {
    const pdfOnly = typeof part?.pdfFile === "string";
    const expectedPdfFile = part?.sourceId === "ibn-kathir"
      ? `tafsir/ibn-kathir/pdfs/v${part.volume}-part${part.part}.pdf`
      : `tafsir/${part?.sourceId}/pdfs/v${part?.volume}.pdf`;
    if (
      !part ||
      !SOURCES.includes(part.sourceId) ||
      !Number.isInteger(part.volume) ||
      part.volume < 1 ||
      !Number.isInteger(part.part) ||
      part.part < 1 ||
      !Array.isArray(part.pages) ||
      typeof part.sourceFile !== "string" ||
      !part.sourceFile.trim() ||
      !/^[a-f0-9]{64}$/u.test(part.sourceSha256) ||
      (pdfOnly
        ? part.pages.length !== 0 ||
          !Number.isInteger(part.pdfPageCount) ||
          part.pdfPageCount < 1 ||
          !Number.isInteger(part.pdfBytes) ||
          part.pdfBytes < 1 ||
          part.pdfFile !== expectedPdfFile
        : part.pages.length === 0 || part.pdfFile !== undefined)
    ) {
      throw new Error("Tafsir part or source provenance is incomplete.");
    }

    const partKey = `${part.sourceId}:${part.volume}:${part.part}`;
    if (seenParts.has(partKey)) {
      throw new Error(`Duplicate tafsir PDF part: ${partKey}.`);
    }
    seenParts.add(partKey);
    seenSources.add(part.sourceId);

    for (let index = 0; index < part.pages.length; index += 1) {
      const page = part.pages[index];
      if (
        !page ||
        page.pdfPage !== index + 1 ||
        typeof page.text !== "string" ||
        !METHODS.includes(page.method) ||
        !QUALITIES.includes(page.quality) ||
        "ayah" in page ||
        "surah" in page ||
        "ayahStart" in page ||
        "ayahEnd" in page
      ) {
        throw new Error(`Tafsir page inventory is incomplete or invalid: ${partKey}.`);
      }

      if (page.method === "pdf-text" && (!page.text.trim() || page.quality !== "readable")) {
        throw new Error(`Invalid extracted text status: ${partKey}, page ${page.pdfPage}.`);
      }
      if (page.method === "ocr" && (
        !page.text.trim() ||
        !Number.isFinite(page.confidence) ||
        page.confidence < 0 ||
        page.confidence > 100 ||
        !["readable", "low-confidence"].includes(page.quality)
      )) {
        throw new Error(`Invalid OCR status: ${partKey}, page ${page.pdfPage}.`);
      }
      if (page.method === "unavailable" && (page.text !== "" || page.quality !== "unavailable")) {
        throw new Error(`Invalid unavailable page status: ${partKey}, page ${page.pdfPage}.`);
      }
    }
  }

  if (seenSources.size !== SOURCES.length) {
    throw new Error("Complete tafsir inventory is missing one or more sources.");
  }
}

function countTafsirPages(parts) {
  const counts = {
    total: 0,
    bySource: Object.fromEntries(SOURCES.map((sourceId) => [sourceId, 0])),
    byMethod: Object.fromEntries(METHODS.map((method) => [method, 0])),
    byQuality: Object.fromEntries(QUALITIES.map((quality) => [quality, 0]))
  };

  for (const part of parts) {
    if (part.pdfFile) {
      counts.total += part.pdfPageCount;
      counts.bySource[part.sourceId] += part.pdfPageCount;
      counts.byMethod.pdf += part.pdfPageCount;
      counts.byQuality.pdf += part.pdfPageCount;
      continue;
    }
    for (const page of part.pages) {
      counts.total += 1;
      counts.bySource[part.sourceId] += 1;
      counts.byMethod[page.method] += 1;
      counts.byQuality[page.quality] += 1;
    }
  }
  return counts;
}

export function buildQuranDataset({ arabic, translation, metadata, tafsir, builtAt = new Date().toISOString() }) {
  const report = validateQuranSources(arabic, translation);
  if (
    !metadata ||
    metadata.chapters?.length !== report.surahCount ||
    metadata.juzs?.length !== 30 ||
    metadata.chapters.some((chapter, index) =>
      chapter.id !== index + 1 ||
      chapter.verses_count !== arabic.surahs[index]?.verses.length
    )
  ) {
    throw new Error("Quran and Tanzil metadata do not match.");
  }
  validateTafsirParts(tafsir);

  const files = {};
  const joinedSurahs = arabic.surahs.map((surah, index) => ({
    id: surah.id,
    verses: surah.verses.map((verse, verseIndex) => ({
      ...verse,
      tr: translation.surahs[index].verses[verseIndex].tr
    }))
  }));
  const searchIndexes = buildQuranSearchIndexes(joinedSurahs);

  addFile(files, "chapters.json", metadata.chapters);
  addFile(files, "juzs.json", metadata.juzs);
  for (const surah of joinedSurahs) {
    addFile(files, `surah/${surah.id}.json`, {
      id: surah.id,
      verses: surah.verses.map(({ n, ar, tr }) => ({ n, ar, tr, fn: [] }))
    });
  }
  addFile(files, "search/ar.json", searchIndexes.ar);
  addFile(files, "search/id.json", searchIndexes.id);

  const catalogs = Object.fromEntries(SOURCES.map((sourceId) => [
    sourceId,
    { sourceId, volumes: [] }
  ]));
  const volumes = new Map();
  for (const part of [...tafsir].sort((left, right) =>
    left.sourceId.localeCompare(right.sourceId) ||
    left.volume - right.volume ||
    left.part - right.part
  )) {
    const file = `tafsir/${part.sourceId}/v${part.volume}/part${part.part}.json`;
    if (!part.pdfFile) {
      addFile(files, file, {
        sourceId: part.sourceId,
        volume: part.volume,
        part: part.part,
        sourceFile: part.sourceFile,
        sourceSha256: part.sourceSha256,
        pages: part.pages
      });
    }

    const volumeKey = `${part.sourceId}:${part.volume}`;
    let volumeRecord = volumes.get(volumeKey);
    if (!volumeRecord) {
      volumeRecord = { sourceId: part.sourceId, volume: part.volume, parts: [] };
      volumes.set(volumeKey, volumeRecord);
      catalogs[part.sourceId].volumes.push(volumeRecord);
    }
    volumeRecord.parts.push(part.pdfFile
      ? { part: part.part, pageCount: part.pdfPageCount, pdfFile: part.pdfFile }
      : { part: part.part, pageCount: part.pages.length, file });
  }
  for (const catalog of Object.values(catalogs)) {
    catalog.volumes.sort((left, right) => left.volume - right.volume);
    for (const volume of catalog.volumes) {
      volume.parts.sort((left, right) => left.part - right.part);
    }
    addFile(files, `tafsir/${catalog.sourceId}/catalog.json`, catalog);
  }

  const assets = Object.fromEntries(tafsir.filter((part) => part.pdfFile).map((part) => [
    part.pdfFile,
    {
      sourcePath: part.filePath,
      sha256: part.sourceSha256,
      bytes: part.pdfBytes
    }
  ]));
  const fileManifest = Object.fromEntries(
    Object.entries(files).sort(([left], [right]) => left.localeCompare(right)).map(([path, text]) => [
      path,
      { sha256: sha256(text), bytes: Buffer.byteLength(text, "utf8") }
    ])
  );
  for (const [path, { sha256: assetSha256, bytes }] of Object.entries(assets)) {
    fileManifest[path] = { sha256: assetSha256, bytes };
  }
  const manifest = {
    version: 1,
    builtAt,
    builderVersion: BUILDER_VERSION,
    parserVersions: {
      quran: "quran-source/1",
      translation: "quran-translation/1",
      metadata: "tanzil-metadata/1",
      tafsir: "tafsir-page/1"
    },
    counts: { surahs: report.surahCount, ayahs: report.verseCount },
    sources: {
      arabic: {
        file: "quran-uthmani.txt",
        sha256: arabic.sourceSha256,
        attribution: "Tanzil.net Uthmani Quran text"
      },
      translation: {
        file: "id.indonesian.txt",
        sha256: translation.sourceSha256,
        recordSha256: translation.recordSha256,
        attribution: "Indonesian Ministry of Religious Affairs, via Tanzil.net",
        rightsStatus: "owner-confirmed; documentary evidence not independently reviewed"
      },
      metadata: {
        file: "quran-data.xml",
        sha256: metadata.sourceSha256,
        version: metadata.version,
        copyright: metadata.copyright,
        license: metadata.license
      },
      tafsir: tafsir.map(({ sourceId, volume, part, sourceFile, sourceSha256, pdfFile }) => ({
        sourceId,
        volume,
        part,
        file: sourceFile,
        sha256: sourceSha256,
        ...(pdfFile ? { pdfFile } : {}),
        rightsStatus: "owner-confirmed; documentary evidence not independently reviewed"
      }))
    },
    tafsir: { pages: countTafsirPages(tafsir) },
    files: fileManifest
  };
  addFile(files, "manifest.json", manifest);

  return { manifest, files, assets };
}