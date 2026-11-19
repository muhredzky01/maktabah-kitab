import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const wasmDirectory = fileURLToPath(new URL("../../node_modules/pdfjs-dist/wasm/", import.meta.url));
const wasmUrl = wasmDirectory.endsWith("/") ? wasmDirectory : `${wasmDirectory}/`;
const UNUSABLE_WORD_LENGTH = 40;

export function hasUsablePdfText(text) {
  if (
    typeof text !== "string" ||
    /[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(text) ||
    !/[\p{L}\p{N}]/u.test(text)
  ) {
    return false;
  }

  // shortcut: catches severe word concatenation; upgrade when broader corruption samples are available.
  return text.split(/\s+/u).every((token) => {
    const wordCharacters = token.match(/[\p{L}\p{N}]+/gu) ?? [];
    const wordLength = wordCharacters.reduce((total, word) => total + word.length, 0);
    return wordLength <= UNUSABLE_WORD_LENGTH;
  });
}

export function createLocalPdfDocumentOptions(data) {
  if (!(data instanceof Uint8Array) || data.byteLength === 0) {
    throw new TypeError("PDF.js requires non-empty PDF bytes");
  }
  return {
    data,
    isEvalSupported: false,
    useSystemFonts: true,
    useWorkerFetch: false,
    verbosity: 0,
    wasmUrl
  };
}

export async function extractPdfPages(filePath) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const bytes = new Uint8Array(await readFile(filePath));
  const loadingTask = getDocument(createLocalPdfDocumentOptions(bytes));

  let document;
  try {
    document = await loadingTask.promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      try {
        const content = await page.getTextContent({ includeMarkedContent: false });
        const text = content.items
          .filter((item) => typeof item.str === "string")
          .map((item) => `${item.str}${item.hasEOL ? "\n" : " "}`)
          .join("");
        pages.push({ pageNumber, text });
      } finally {
        page.cleanup();
      }
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
