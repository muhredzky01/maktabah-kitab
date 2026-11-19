import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { handlePdfJsRejection } from "./pdfjs-error-policy.js";

const sourceDirectory = process.argv[2];
const shouldWrite = process.argv.includes("--write");
const migrateExisting = process.argv.includes("--migrate-existing");
if (!sourceDirectory && !migrateExisting) {
  throw new Error("Provide the local KUMPULAN KITAP source directory.");
}

const projectDirectory = fileURLToPath(new URL("../", import.meta.url));
const catalogPath = path.join(projectDirectory, "src", "kumpulanKitap.json");
const outlineDirectory = path.join(projectDirectory, "public", "book-outlines");
const sourceRoot = sourceDirectory ? path.resolve(sourceDirectory) : "";
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
let booksWithOutlines = 0;
let totalEntries = 0;
let missingFiles = 0;
let failedFiles = 0;
let unresolvedEntries = 0;
let activeFileName = "";
const malformedPdfJsRejections = new Map();
const failedFileNames = new Set();

async function writeCatalogAndOutlines() {
  await mkdir(outlineDirectory, { recursive: true });
  for (const book of catalog) {
    if (Array.isArray(book.outline) && book.outline.length) {
      if (!/^local-[a-f0-9]+$/i.test(book.id)) {
        throw new Error(`Unexpected kitab ID for outline sidecar: ${book.id}`);
      }
      const outlinePath = path.join(outlineDirectory, `${book.id}.json`);
      const outline = {
        outlineSource: book.outlineSource,
        pageCount: book.pageCount,
        outline: book.outline
      };
      const temporaryPath = `${outlinePath}.tmp`;
      await writeFile(temporaryPath, `${JSON.stringify(outline)}\n`, "utf8");
      await rename(temporaryPath, outlinePath);
      book.outlineAvailable = true;
    } else {
      delete book.outlineAvailable;
    }
    delete book.outline;
    delete book.outlineSource;
  }

  const temporaryPath = `${catalogPath}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  await rename(temporaryPath, catalogPath);
}

if (migrateExisting) {
  if (!shouldWrite) throw new Error("Use --write with --migrate-existing to update the catalog.");
  await writeCatalogAndOutlines();
  console.log(JSON.stringify({
    catalogPdfs: catalog.length,
    booksWithPdfOutlines: catalog.filter((book) => book.outlineAvailable).length,
    migratedExistingOutlines: true,
    wroteCatalog: true
  }, null, 2));
  process.exit(0);
}

process.on("unhandledRejection", (error) => {
  const handled = handlePdfJsRejection(error, activeFileName, (fileName) => {
    malformedPdfJsRejections.set(
      fileName,
      (malformedPdfJsRejections.get(fileName) ?? 0) + 1
    );
  });
  if (!handled) throw error;
});

for (const [index, book] of catalog.entries()) {
  activeFileName = book.fileName;
  const filePath = path.join(sourceRoot, book.fileName);
  let data;
  try {
    data = new Uint8Array(await readFile(filePath));
  } catch (error) {
    if (error.code === "ENOENT") {
      missingFiles += 1;
      console.error(`Missing source PDF: ${book.fileName}`);
      continue;
    }
    failedFiles += 1;
    console.error(`Cannot read ${book.fileName}: ${error.message}`);
    continue;
  }

  let task;
  try {
    task = getDocument({ data, disableFontFace: true, useSystemFonts: true });
    const pdf = await task.promise;
    const outline = await pdf.getOutline();
    const entries = [];
    const seen = new Set();

    async function appendItems(items) {
      for (const item of items ?? []) {
        const title = String(item.title ?? "").replace(/\s+/g, " ").trim();
        let destination = item.dest;
        if (typeof destination === "string") {
          destination = await pdf.getDestination(destination);
        }

        if (title && Array.isArray(destination) && destination[0]) {
          try {
            const page = (await pdf.getPageIndex(destination[0])) + 1;
            const key = `${title}\0${page}`;
            if (page <= pdf.numPages && !seen.has(key)) {
              seen.add(key);
              entries.push({ title, page });
            }
          } catch {
            unresolvedEntries += 1;
          }
        } else if (title && item.dest) {
          unresolvedEntries += 1;
        }
        await appendItems(item.items);
      }
    }

    await appendItems(outline);
    if (entries.length) {
      book.outline = entries;
      book.outlineSource = "pdf-outline";
      book.pageCount = pdf.numPages;
      booksWithOutlines += 1;
      totalEntries += entries.length;
    } else {
      delete book.outline;
      delete book.outlineSource;
      book.pageCount = pdf.numPages;
    }
  } catch (error) {
    failedFiles += 1;
    failedFileNames.add(book.fileName);
    console.error(`Cannot inspect ${book.fileName}: ${error.message}`);
  } finally {
    try {
      await task?.destroy();
    } catch (error) {
      console.warn(`PDF parser cleanup failed for ${book.fileName}: ${error.message}`);
    }
    await new Promise((resolve) => setImmediate(resolve));
  }

  const parserRejections = malformedPdfJsRejections.get(book.fileName) ?? 0;
  if (parserRejections) {
    if (book.outlineSource === "pdf-outline") {
      booksWithOutlines -= 1;
      totalEntries -= book.outline.length;
    }
    delete book.outline;
    delete book.outlineSource;
    delete book.pageCount;
    if (!failedFileNames.has(book.fileName)) {
      failedFiles += 1;
      failedFileNames.add(book.fileName);
    }
    console.error(
      `Cannot verify PDF outline for ${book.fileName}: ${parserRejections} malformed parser rejections.`
    );
  }
  activeFileName = "";

  if ((index + 1) % 25 === 0 || index + 1 === catalog.length) {
    console.log(`Inspected ${index + 1}/${catalog.length} catalog PDFs.`);
  }
}

if (shouldWrite) {
  await writeCatalogAndOutlines();
}

console.log(JSON.stringify({
  catalogPdfs: catalog.length,
  booksWithPdfOutlines: booksWithOutlines,
  outlineEntries: totalEntries,
  unresolvedOutlineEntries: unresolvedEntries,
  missingFiles,
  malformedPdfJsFiles: malformedPdfJsRejections.size,
  failedFiles,
  wroteCatalog: shouldWrite
}, null, 2));
if (missingFiles || failedFiles) process.exitCode = 1;
