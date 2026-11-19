import { readdir } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import { hasUsablePdfText } from "./pdfText.js";

const SOURCES = [
  {
    sourceId: "qurtubi",
    rootKey: "qurtubiRoot",
    parseFileName: (name) => {
      const match = /^Tafsir\s+(?:Al\s+)?Qurthubi\s+(?:Jilid\s+)?(\d{1,2})(?:\s+\(End\))?\.pdf$/iu.exec(name);
      return match ? { volume: Number(match[1]), part: 1 } : null;
    }
  },
  {
    sourceId: "tabari",
    rootKey: "tabariRoot",
    parseFileName: (name) => {
      const match = /^Tafsir\s+Thabari\s+(\d{1,2})\.pdf$/iu.exec(name);
      return match ? { volume: Number(match[1]), part: 1 } : null;
    }
  },
  {
    sourceId: "ibn-kathir",
    rootKey: "ibnKathirRoot",
    parseFileName: (name) => {
      const match = /^Tafsir\s+Ibnu\s+Katsir\s+(\d{1,2})(?:\s+([a-z])|[.](\d{1,2}))(?:\s+\([^)]*\))?\.pdf$/iu.exec(name);
      if (!match) return null;
      const part = match[2] ? match[2].toLowerCase().charCodeAt(0) - 96 : Number(match[3]);
      return { volume: Number(match[1]), part };
    }
  }
];
const EXPECTED_PARTS_PER_VOLUME = {
  qurtubi: Array(20).fill(1),
  tabari: Array(26).fill(1),
  "ibn-kathir": [4, 4, 4, 4, 4, 5, 5, 6]
};

async function findPdfFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findPdfFiles(entryPath)));
    } else if (entry.isFile() && extname(entry.name).toLowerCase() === ".pdf") {
      files.push(entryPath);
    }
  }
  return files;
}

export async function enumerateTafsirPdfs(roots) {
  const parts = [];
  const seen = new Set();

  for (const source of SOURCES) {
    const root = roots?.[source.rootKey];
    if (typeof root !== "string" || root.trim() === "") {
      throw new Error(`Missing PDF root for ${source.sourceId} (${source.rootKey})`);
    }

    const files = await findPdfFiles(resolve(root));
    if (files.length === 0) {
      throw new Error(`No PDF files found for ${source.sourceId}: ${resolve(root)}`);
    }

    for (const filePath of files) {
      const fileName = basename(filePath).replace(/\s+/gu, " ").trim();
      const parsed = source.parseFileName(fileName);
      if (!parsed || parsed.volume < 1 || parsed.part < 1) {
        throw new Error(`Cannot determine ${source.sourceId} volume/part from PDF path: ${filePath}`);
      }

      const key = `${source.sourceId}:${parsed.volume}:${parsed.part}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate tafsir PDF volume/part ${key}: ${filePath}`);
      }
      seen.add(key);
      parts.push({
        sourceId: source.sourceId,
        volume: parsed.volume,
        part: parsed.part,
        filePath: resolve(filePath)
      });
    }
  }

  return parts.sort((left, right) =>
    left.sourceId.localeCompare(right.sourceId) ||
    left.volume - right.volume ||
    left.part - right.part
  );
}

export function validateTafsirInventory(parts) {
  if (!Array.isArray(parts)) {
    throw new TypeError("Tafsir PDF inventory must be an array.");
  }

  const expected = [];
  for (const [sourceId, volumeParts] of Object.entries(EXPECTED_PARTS_PER_VOLUME)) {
    volumeParts.forEach((partCount, index) => {
      for (let part = 1; part <= partCount; part += 1) {
        expected.push(`${sourceId}:${index + 1}:${part}`);
      }
    });
  }
  expected.sort();

  if (!Array.isArray(parts)) {
    throw new TypeError("Tafsir PDF inventory must be an array.");
  }
  const actual = parts.map((entry) => {
    const { sourceId, volume, part } = entry ?? {};
    if (
      !Object.hasOwn(EXPECTED_PARTS_PER_VOLUME, sourceId) ||
      !Number.isInteger(volume) ||
      volume < 1 ||
      !Number.isInteger(part) ||
      part < 1
    ) {
      return "invalid";
    }
    return `${sourceId}:${volume}:${part}`;
  }).sort();
  const actualSources = new Set(parts.map((entry) => entry?.sourceId));

  if (
    actual.length === 0 ||
    new Set(actual).size !== actual.length ||
    actual.some((key) => key === "invalid" || !expected.includes(key)) ||
    SOURCES.some(({ sourceId }) => !actualSources.has(sourceId))
  ) {
    throw new Error(
      `Tafsir PDF inventory is incomplete or invalid; expected available parts from all ${SOURCES.length} sources, found ${parts.length}.`
    );
  }
  return actual.length;
}

export function createTafsirBuildPlan(parts) {
  if (!Array.isArray(parts)) {
    throw new TypeError("Tafsir PDF inventory must be an array.");
  }
  return { ocrParts: [], pdfOnlyParts: parts.slice() };
}

function assertPageNumber(pageNumber, pageCount, label) {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pageCount) {
    throw new Error(`Invalid ${label} page ${pageNumber}; expected 1-${pageCount}`);
  }
}

export async function buildTafsirPart(pdfPart, { extractTextPage, ocrPage }) {
  if (
    !pdfPart ||
    !["qurtubi", "tabari", "ibn-kathir"].includes(pdfPart.sourceId) ||
    !Number.isInteger(pdfPart.volume) ||
    pdfPart.volume < 1 ||
    !Number.isInteger(pdfPart.part) ||
    pdfPart.part < 1
  ) {
    throw new TypeError("Tafsir PDF part requires a supported source, volume, and part.");
  }
  if (typeof extractTextPage !== "function" || typeof ocrPage !== "function") {
    throw new TypeError("Tafsir PDF processing requires text extraction and OCR functions.");
  }
  if (
    (pdfPart.sourceFile !== undefined &&
      (typeof pdfPart.sourceFile !== "string" || !pdfPart.sourceFile.trim())) ||
    (pdfPart.sourceSha256 !== undefined &&
      !/^[a-f0-9]{64}$/u.test(pdfPart.sourceSha256))
  ) {
    throw new TypeError("Tafsir PDF source provenance is invalid.");
  }

  const extractedPages = await extractTextPage(pdfPart);
  if (!Array.isArray(extractedPages) || extractedPages.length === 0) {
    throw new Error("Tafsir page inventory is incomplete or invalid.");
  }

  const pageCount = pdfPart.pageCount ?? extractedPages.length;
  if (!Number.isInteger(pageCount) || pageCount < 1 || extractedPages.length !== pageCount) {
    throw new Error("Tafsir page inventory is incomplete or invalid.");
  }

  const pages = [];
  for (let index = 0; index < extractedPages.length; index += 1) {
    const extractedPage = extractedPages[index];
    const pageNumber = index + 1;
    if (
      extractedPage?.pageNumber !== pageNumber ||
      typeof extractedPage.text !== "string"
    ) {
      throw new Error("Tafsir page inventory is incomplete or invalid.");
    }

    if (pdfPart.sourceId !== "ibn-kathir" && hasUsablePdfText(extractedPage.text)) {
      pages.push({
        pdfPage: pageNumber,
        text: extractedPage.text,
        method: "pdf-text",
        quality: "readable"
      });
      continue;
    }

    const ocrResult = await ocrPage(pdfPart, pageNumber);
    if (
      !ocrResult ||
      ocrResult.method !== "ocr" ||
      typeof ocrResult.text !== "string" ||
      !Number.isFinite(ocrResult.confidence) ||
      ocrResult.confidence < 0 ||
      ocrResult.confidence > 100 ||
      !["blank", "low-confidence", "readable"].includes(ocrResult.quality)
    ) {
      throw new TypeError(`Invalid OCR result for PDF page ${pageNumber}.`);
    }

    const unavailable = ocrResult.quality === "blank" || !ocrResult.text.trim();
    pages.push({
      pdfPage: pageNumber,
      text: unavailable ? "" : ocrResult.text,
      method: unavailable ? "unavailable" : "ocr",
      confidence: ocrResult.confidence,
      quality: unavailable ? "unavailable" : ocrResult.quality
    });
  }

  return {
    sourceId: pdfPart.sourceId,
    volume: pdfPart.volume,
    part: pdfPart.part,
    ...(pdfPart.sourceFile ? { sourceFile: pdfPart.sourceFile } : {}),
    ...(pdfPart.sourceSha256 ? { sourceSha256: pdfPart.sourceSha256 } : {}),
    pages
  };
}

export function selectPilotPages(inventory) {
  if (!Array.isArray(inventory)) {
    throw new TypeError("Tafsir inventory must be an array");
  }

  const selected = [];
  for (const part of inventory) {
    const { sourceId, volume, part: partNumber, filePath, pageCount } = part;
    if (!Number.isInteger(pageCount) || pageCount < 1) {
      throw new Error(`Invalid page count for ${sourceId} volume ${volume}, part ${partNumber}`);
    }

    let pageNumbers = [];
    if (sourceId === "ibn-kathir") {
      pageNumbers = [Math.ceil(pageCount / 2)];
    } else if (sourceId === "qurtubi" || sourceId === "tabari") {
      if (!Array.isArray(part.noTextPages)) {
        throw new Error(`Missing no-text page inventory for ${sourceId} volume ${volume}, part ${partNumber}`);
      }
      const pages = [...new Set(part.noTextPages)].sort((left, right) => left - right);
      for (const pageNumber of pages) assertPageNumber(pageNumber, pageCount, "no-text");
      if (pages.length > 0) {
        pageNumbers = [...new Set([pages[0], pages[Math.floor((pages.length - 1) / 2)], pages.at(-1)])];
      }
    } else {
      throw new Error(`Unsupported tafsir source in inventory: ${sourceId}`);
    }

    for (const pageNumber of pageNumbers) {
      selected.push({ sourceId, volume, part: partNumber, filePath, pageNumber });
    }
  }

  return selected.sort((left, right) =>
    left.sourceId.localeCompare(right.sourceId) ||
    left.volume - right.volume ||
    left.part - right.part ||
    left.pageNumber - right.pageNumber
  );
}
