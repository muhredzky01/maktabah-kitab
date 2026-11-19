import { readdir, stat } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { extractPdfPages } from "./quran/pdfText.js";
import {
  parseTafsirReferences,
  TafsirReferenceError
} from "./quran/tafsirMapping.js";

const SOURCES = [
  {
    sourceId: "qurtubi",
    directory: "Tafsir Al Qurthubi",
    expectedVolumes: 20,
    getVolume(filePath) {
      const file = basename(filePath);
      const match = /^Tafsir (?:Qurthubi 0?(\d+)|Al Qurthubi Jilid (\d+)(?: \(End\))?)\.pdf$/iu.exec(file);
      return match ? Number(match[1] ?? match[2]) : null;
    }
  },
  {
    sourceId: "tabari",
    directory: "Tafsir Ath Thabari",
    expectedVolumes: 26,
    getVolume(filePath) {
      const match = /^Tafsir\s+Thabari\s+(\d+)\.pdf$/iu.exec(basename(filePath));
      return match ? Number(match[1]) : null;
    }
  },
  {
    sourceId: "ibnKathir",
    directory: "Tafsir Ibnu Katsir",
    expectedVolumes: 8,
    getVolume(filePath) {
      const match = /^Tafsir Ibnu Katsir (\d+) \(/u.exec(basename(dirname(filePath)));
      return match ? Number(match[1]) : null;
    }
  }
];

async function collectPdfs(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectPdfs(path));
    } else if (entry.isFile() && /\.pdf$/iu.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

async function auditFile(sourceRoot, sourceId, volume, filePath) {
  const fileInfo = await stat(filePath);
  const pages = await extractPdfPages(filePath);
  const coveredAyahs = new Set();
  const seenPassages = new Set();
  const malformedReferences = [];
  let textPageCount = 0;
  let extractedCharacters = 0;
  let referencePageCount = 0;
  let segmentCount = 0;
  let repeatedPassageCount = 0;

  for (const page of pages) {
    if (page.text.trim()) {
      textPageCount += 1;
      extractedCharacters += page.text.length;
    }

    let segments;
    try {
      segments = parseTafsirReferences(page.text, sourceId, {
        volume,
        page: page.pageNumber
      });
    } catch (error) {
      if (!(error instanceof TafsirReferenceError)) throw error;
      malformedReferences.push({ page: page.pageNumber, message: error.message });
      continue;
    }

    if (segments.length) referencePageCount += 1;
    segmentCount += segments.length;
    for (const segment of segments) {
      for (let ayah = segment.ayahStart; ayah <= segment.ayahEnd; ayah += 1) {
        coveredAyahs.add(`${segment.surah}:${ayah}`);
      }
      const signature = [
        segment.surah,
        segment.ayahStart,
        segment.ayahEnd,
        segment.text.trimEnd()
      ].join("\u0000");
      if (seenPassages.has(signature)) repeatedPassageCount += 1;
      else seenPassages.add(signature);
    }
  }

  return {
    sourceId,
    volume,
    file: relative(sourceRoot, filePath),
    fileBytes: fileInfo.size,
    pageCount: pages.length,
    textPageCount,
    emptyPageCount: pages.length - textPageCount,
    textCoverage: pages.length ? textPageCount / pages.length : 0,
    extractedCharacters,
    referencePageCount,
    segmentCount,
    explicitAyahCoverage: coveredAyahs.size,
    coveredAyahKeys: [...coveredAyahs],
    repeatedPassageCount,
    malformedReferences
  };
}

function parseSourceRoot(args) {
  const index = args.indexOf("--source-root");
  if (index < 0 || !args[index + 1] || args[index + 1].startsWith("--")) {
    throw new Error(
      "Gunakan --source-root <path> untuk menunjuk folder yang berisi tiga direktori tafsir."
    );
  }
  return resolve(args[index + 1]);
}

async function main() {
  const sourceRoot = parseSourceRoot(process.argv.slice(2));
  const files = [];
  const missingVolumes = [];

  for (const source of SOURCES) {
    const directory = join(sourceRoot, source.directory);
    const paths = await collectPdfs(directory);
    const volumes = paths
      .map((path) => ({ path, volume: source.getVolume(path) }))
      .filter(({ volume }) => Number.isInteger(volume) && volume >= 1);
    const present = new Set(volumes.map(({ volume }) => volume));
    for (let volume = 1; volume <= source.expectedVolumes; volume += 1) {
      if (!present.has(volume)) missingVolumes.push({ sourceId: source.sourceId, volume });
    }

    for (const { path, volume } of volumes.sort((a, b) =>
      a.volume - b.volume || a.path.localeCompare(b.path)
    )) {
      files.push(await auditFile(sourceRoot, source.sourceId, volume, path));
    }
  }

  const sources = SOURCES.map((source) => {
    const volumes = files.filter((file) => file.sourceId === source.sourceId);
    const pageCount = volumes.reduce((sum, volume) => sum + volume.pageCount, 0);
    const textPageCount = volumes.reduce((sum, volume) => sum + volume.textPageCount, 0);
    const coveredAyahs = new Set(volumes.flatMap((volume) => volume.coveredAyahKeys));
    return {
      sourceId: source.sourceId,
      expectedVolumes: source.expectedVolumes,
      volumeCount: new Set(volumes.map((volume) => volume.volume)).size,
      fileCount: volumes.length,
      pageCount,
      textPageCount,
      emptyPageCount: pageCount - textPageCount,
      textCoverage: pageCount ? textPageCount / pageCount : 0,
      explicitAyahCoverage: coveredAyahs.size,
      files: volumes.map(({ coveredAyahKeys, ...volume }) => volume)
    };
  });

  console.log(JSON.stringify({ sourceRoot, missingVolumes, sources }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
