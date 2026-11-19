import { createHash } from "node:crypto";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile
} from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createLocalOcrWorker, ocrPdfPage } from "./quran/localOcr.js";
import { parseTanzilMetadata } from "./quran/metadataData.js";
import { createLocalPdfDocumentOptions } from "./quran/pdfText.js";
import {
  parseQuranText,
  validateQuranSources,
  validateQuranText
} from "./quran/sourceData.js";
import { buildQuranDataset } from "./quran/staticDataset.js";
import { parseTranslationText } from "./quran/translationData.js";
import {
  buildTafsirPart,
  createTafsirBuildPlan,
  enumerateTafsirPdfs,
  validateTafsirInventory
} from "./quran/tafsirPages.js";

const LOW_CONFIDENCE_THRESHOLD = 50;
const DEFAULT_CACHE_DIRECTORY = join(tmpdir(), "maktabah-quran-tafsir-cache-v1");
const HELP = [
  "Usage: node scripts/build-quran-data.mjs --arabic PATH --translation PATH --metadata PATH",
  "  --qurtubi-root PATH --tabari-root PATH --ibn-kathir-root PATH --output PATH",
  "  [--cache PATH]",
  "",
  "Validation-only mode:",
  "  node scripts/build-quran-data.mjs --arabic PATH --validate-arabic-only"
].join("\n");

function parseArgs(args) {
  if (args.length === 1 && args[0] === "--help") return { help: true };
  const validateArabicOnly = args.includes("--validate-arabic-only");
  const values = args.filter((arg) => arg !== "--validate-arabic-only");
  const options = {};
  for (let index = 0; index < values.length; index += 2) {
    const key = values[index];
    const value = values[index + 1];
    if (!key?.startsWith("--") || !value || value.startsWith("--")) {
      throw new Error(`Invalid argument near: ${key ?? "(end of arguments)"}`);
    }
    const name = key.slice(2);
    if (![
      "arabic",
      "translation",
      "metadata",
      "qurtubi-root",
      "tabari-root",
      "ibn-kathir-root",
      "output",
      "cache"
    ].includes(name)) {
      throw new Error(`Unsupported argument: ${key}`);
    }
    if (Object.hasOwn(options, name)) throw new Error(`Duplicate argument: ${key}`);
    options[name] = value;
  }
  if (!options.arabic) throw new Error("Required argument is missing: --arabic");
  if (validateArabicOnly) return { ...options, validateArabicOnly };

  for (const name of [
    "translation",
    "metadata",
    "qurtubi-root",
    "tabari-root",
    "ibn-kathir-root",
    "output"
  ]) {
    if (!options[name]) throw new Error(`Required argument is missing: --${name}`);
  }
  return {
    ...options,
    validateArabicOnly,
    output: resolve(options.output),
    cache: resolve(options.cache ?? DEFAULT_CACHE_DIRECTORY)
  };
}

function parseQuranSources(arabicText, translationText, metadataText) {
  const arabic = parseQuranText(arabicText);
  const translation = parseTranslationText(translationText);
  const metadata = parseTanzilMetadata(metadataText);
  validateQuranSources(arabic, translation);
  return { arabic, translation, metadata };
}

function hashBytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function serializeError(error) {
  return error instanceof Error ? error.message : String(error);
}

function cachedPartPath(cacheDirectory, part) {
  return join(
    cacheDirectory,
    part.sourceId,
    `v${part.volume}`,
    `part${part.part}.json`
  );
}

function isCachedPartValid(cached, pdfPart) {
  return cached?.sourceId === pdfPart.sourceId &&
    cached.volume === pdfPart.volume &&
    cached.part === pdfPart.part &&
    cached.sourceFile === pdfPart.sourceFile &&
    cached.sourceSha256 === pdfPart.sourceSha256 &&
    Array.isArray(cached.pages) &&
    cached.pages.length === pdfPart.pageCount &&
    cached.pages.every((page, index) => page?.pdfPage === index + 1);
}

async function loadCachedPart(cacheDirectory, pdfPart) {
  const path = cachedPartPath(cacheDirectory, pdfPart);
  let contents;
  try {
    contents = await readFile(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }

  let cached;
  try {
    cached = JSON.parse(contents);
  } catch (error) {
    throw new Error(`Invalid tafsir cache JSON at ${path}: ${serializeError(error)}`, { cause: error });
  }
  return isCachedPartValid(cached, pdfPart) ? cached : null;
}

async function listCachedOcrPartIds(cacheDirectory) {
  const parts = [];
  for (const sourceId of ["qurtubi", "ibn-kathir"]) {
    let volumes;
    try {
      volumes = await readdir(join(cacheDirectory, sourceId), { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }

    for (const volumeEntry of volumes) {
      const volumeMatch = /^v(\d+)$/u.exec(volumeEntry.name);
      if (!volumeEntry.isDirectory() || !volumeMatch) continue;
      const files = await readdir(join(cacheDirectory, sourceId, volumeEntry.name), {
        withFileTypes: true
      });
      for (const file of files) {
        const partMatch = /^part(\d+)\.json$/u.exec(file.name);
        if (file.isFile() && partMatch) {
          parts.push({
            sourceId,
            volume: Number(volumeMatch[1]),
            part: Number(partMatch[1])
          });
        }
      }
    }
  }
  return parts;
}

export async function includeCachedOcrPartsForMissingPdfs(pdfParts, cacheDirectory) {
  const completed = [...pdfParts];
  const sourceKeys = new Set(completed.map(({ sourceId, volume, part }) =>
    `${sourceId}:${volume}:${part}`
  ));

  for (const identity of await listCachedOcrPartIds(cacheDirectory)) {
    const key = `${identity.sourceId}:${identity.volume}:${identity.part}`;
    if (sourceKeys.has(key)) continue;

    const path = cachedPartPath(cacheDirectory, identity);
    let cached;
    try {
      cached = JSON.parse(await readFile(path, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") {
        throw new Error(`Cached OCR part disappeared for ${key}.`, { cause: error });
      }
      if (error instanceof SyntaxError) {
        throw new Error(`Invalid tafsir cache JSON at ${path}: ${serializeError(error)}`, { cause: error });
      }
      throw error;
    }

    const pdfPart = {
      ...identity,
      sourceFile: cached?.sourceFile,
      sourceSha256: cached?.sourceSha256,
      pageCount: Array.isArray(cached?.pages) ? cached.pages.length : 0
    };
    if (
      typeof pdfPart.sourceFile !== "string" ||
      !pdfPart.sourceFile.trim() ||
      !/^[a-f0-9]{64}$/u.test(pdfPart.sourceSha256 ?? "") ||
      !isCachedPartValid(cached, pdfPart)
    ) {
      throw new Error(`Missing source PDF and valid cached OCR part for ${key}.`);
    }
    completed.push(pdfPart);
    sourceKeys.add(key);
  }
  return completed;
}

async function saveCachedPart(cacheDirectory, part) {
  const path = cachedPartPath(cacheDirectory, part);
  const temporaryPath = `${path}.${process.pid}.tmp`;
  await mkdir(dirname(path), { recursive: true });
  try {
    await writeFile(temporaryPath, JSON.stringify(part), "utf8");
    await rm(path, { force: true });
    await rename(temporaryPath, path);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function extractPageText(page) {
  const content = await page.getTextContent({ includeMarkedContent: false });
  return content.items
    .filter((item) => typeof item.str === "string")
    .map((item) => `${item.str}${item.hasEOL ? "\n" : " "}`)
    .join("");
}

async function processPdfPart(pdfPart, worker, cacheDirectory) {
  if (!pdfPart.filePath) {
    const cached = await loadCachedPart(cacheDirectory, pdfPart);
    if (!cached) {
      throw new Error(
        `Cached OCR part is invalid for missing source PDF: ${pdfPart.sourceId} v${pdfPart.volume} part ${pdfPart.part}.`
      );
    }
    return cached;
  }

  const bytes = new Uint8Array(await readFile(pdfPart.filePath));
  const sourceSha256 = hashBytes(bytes);
  const loadingTask = getDocument(createLocalPdfDocumentOptions(bytes));
  let document;
  try {
    document = await loadingTask.promise;
    if (!document.numPages) {
      throw new Error(`PDF contains no pages: ${pdfPart.filePath}`);
    }

    const sourcePart = {
      ...pdfPart,
      pageCount: document.numPages,
      sourceFile: basename(pdfPart.filePath),
      sourceSha256
    };
    const cached = await loadCachedPart(cacheDirectory, sourcePart);
    if (cached) return cached;

    const built = await buildTafsirPart(sourcePart, {
      extractTextPage: async () => {
        const pages = [];
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
          if (pdfPart.sourceId === "ibn-kathir") {
            pages.push({ pageNumber, text: "" });
            continue;
          }

          const page = await document.getPage(pageNumber);
          try {
            pages.push({ pageNumber, text: await extractPageText(page) });
          } finally {
            page.cleanup();
          }
        }
        return pages;
      },
      ocrPage: async (_part, pageNumber) => {
        const page = await document.getPage(pageNumber);
        try {
          return await ocrPdfPage({
            page,
            language: "ind+ara",
            lowConfidenceThreshold: LOW_CONFIDENCE_THRESHOLD,
            recognize: (image) => worker.recognize(image)
          });
        } finally {
          page.cleanup();
        }
      }
    });
    await saveCachedPart(cacheDirectory, built);
    return built;
  } finally {
    await loadingTask.destroy();
  }
}

export async function inspectPdfOnlyPart(pdfPart) {
  const bytes = new Uint8Array(await readFile(pdfPart.filePath));
  const pdfBytes = bytes.byteLength;
  const sourceSha256 = hashBytes(bytes);
  const loadingTask = getDocument(createLocalPdfDocumentOptions(bytes));
  try {
    const document = await loadingTask.promise;
    if (!document.numPages) {
      throw new Error(`PDF contains no pages: ${pdfPart.filePath}`);
    }
    return {
      sourceId: pdfPart.sourceId,
      volume: pdfPart.volume,
      part: pdfPart.part,
      sourceFile: basename(pdfPart.filePath),
      sourceSha256,
      filePath: pdfPart.filePath,
      pdfFile: pdfPart.sourceId === "ibn-kathir"
        ? `tafsir/ibn-kathir/pdfs/v${pdfPart.volume}-part${pdfPart.part}.pdf`
        : `tafsir/${pdfPart.sourceId}/pdfs/v${pdfPart.volume}.pdf`,
      pdfBytes,
      pdfPageCount: document.numPages,
      pages: []
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function processPartsConcurrently(parts, workerCount, createWorker, processPart) {
  if (
    !Array.isArray(parts) ||
    !Number.isInteger(workerCount) ||
    workerCount < 1 ||
    typeof createWorker !== "function" ||
    typeof processPart !== "function"
  ) {
    throw new TypeError("Tafsir processing requires parts, workers, and processing functions.");
  }

  const workers = [];
  const results = new Array(parts.length);
  let nextIndex = 0;
  let failure;
  let failed = false;
  try {
    for (let index = 0; index < Math.min(workerCount, parts.length); index += 1) {
      workers.push(await createWorker());
    }

    await Promise.all(workers.map(async (worker) => {
      while (!failed) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= parts.length) return;
        try {
          results[index] = await processPart(parts[index], worker, index);
        } catch (error) {
          failed = true;
          failure = error;
        }
      }
    }));

    if (failed) throw failure;
    return results;
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}

function countPageTotals(parts) {
  const counts = Object.fromEntries(
    [...new Set(parts.map(({ sourceId }) => sourceId))].map((sourceId) => [sourceId, 0])
  );
  for (const part of parts) counts[part.sourceId] += part.pdfPageCount ?? part.pages.length;
  return counts;
}

async function ensureOutputDoesNotExist(output) {
  try {
    await stat(output);
    throw new Error(`Output path already exists; choose an empty path: ${output}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function writeDataset(output, files, assets = {}) {
  await ensureOutputDoesNotExist(output);
  const parent = dirname(output);
  await mkdir(parent, { recursive: true });
  const staging = await mkdtemp(join(parent, `${basename(output)}.build-`));
  let moved = false;
  try {
    for (const [relativePath, contents] of Object.entries(files)) {
      const path = join(staging, relativePath);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, contents, "utf8");
    }
    for (const [relativePath, asset] of Object.entries(assets)) {
      const path = join(staging, relativePath);
      await mkdir(dirname(path), { recursive: true });
      await copyFile(asset.sourcePath, path);
    }
    await rename(staging, output);
    moved = true;
  } finally {
    if (!moved) await rm(staging, { recursive: true, force: true });
  }
}

async function build(options) {
  await ensureOutputDoesNotExist(options.output);
  const [arabicText, translationText, metadataText] = await Promise.all([
    readFile(options.arabic, "utf8"),
    readFile(options.translation, "utf8"),
    readFile(options.metadata, "utf8")
  ]);
  const sources = parseQuranSources(arabicText, translationText, metadataText);
  const tafsirPdfs = await enumerateTafsirPdfs({
    qurtubiRoot: resolve(options["qurtubi-root"]),
    tabariRoot: resolve(options["tabari-root"]),
    ibnKathirRoot: resolve(options["ibn-kathir-root"])
  });
  validateTafsirInventory(tafsirPdfs);
  const { pdfOnlyParts } = createTafsirBuildPlan(tafsirPdfs);
  const pdfTafsir = [];
  for (const [index, part] of pdfOnlyParts.entries()) {
    console.log(
      `Indexing ${part.sourceId} PDF ${index + 1}/${pdfOnlyParts.length}: v${part.volume}, part ${part.part}`
    );
    const result = await inspectPdfOnlyPart(part);
    pdfTafsir.push(result);
    console.log(`Indexed ${result.sourceId} v${result.volume} part ${result.part}: ${result.pdfPageCount} pages`);
  }

  const tafsir = pdfTafsir;
  const pageCounts = countPageTotals(tafsir);
  const dataset = buildQuranDataset({ ...sources, tafsir });
  await writeDataset(options.output, dataset.files, dataset.assets);
  console.log(JSON.stringify({
    surahs: dataset.manifest.counts.surahs,
    ayahs: dataset.manifest.counts.ayahs,
    tafsirPages: pageCounts,
    output: options.output,
    files: Object.keys(dataset.files).length
  }, null, 2));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(HELP);
    return;
  }

  if (options.validateArabicOnly) {
    const sourceText = await readFile(options.arabic, "utf8");
    const dataset = parseQuranText(sourceText);
    const report = validateQuranText(dataset);
    console.log(JSON.stringify({ ...report, sourceSha256: dataset.sourceSha256 }, null, 2));
    return;
  }
  await build(options);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(serializeError(error));
    process.exitCode = 1;
  });
}
