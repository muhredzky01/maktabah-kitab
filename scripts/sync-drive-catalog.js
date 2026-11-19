import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  extractDriveApiKeys,
  fetchDriveApiPages,
  isNonBookEntry,
  normalizeBookTitle,
  parseFolderItems
} from "../src/driveCatalog.js";
import { curateCatalogBooks } from "../src/catalogTaxonomy.js";

const ignoredFolders = /kumpulan film islami|gabung grup buku|akses gdrive|jasa copy|shortcut to|info akses.*copy|promo/i;
const bookFormats = /\.(pdf|epub|mobi|azw3|djvu|docx?|rtf|txt)$/i;
const supportedFormats = new Set(["pdf", "epub", "mobi", "azw3", "djvu", "doc", "docx", "rtf", "txt"]);
const roots = [
  { id: "1FjqTXSvZEHCd15TUhl0qk_zo0hjh_Xq1", name: "Koleksi Ebook Ilmu" },
  { id: "1Y4nlYY5Hpy_EyzTLlvHpntygblCIwi_g", name: "Koleksi Kitab" }
];
let driveApiConfigPromise;

async function fetchFolder(id) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(`https://drive.google.com/drive/folders/${id}`, {
        signal: AbortSignal.timeout(25000)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw new Error(`Tidak dapat membaca folder Drive ${id}`);
}

function identifyLanguage(path) {
  if (path.some((part) => /^Bahasa Indonesia$/i.test(part))) return "id";
  if (path.some((part) => /^Bahasa Arab$/i.test(part))) return "ar";
  if (path.some((part) => /^Bahasa Inggris$/i.test(part))) return "en";
  return "unknown";
}

async function syncCatalog() {
  const queue = roots.map((root) => ({ ...root, path: [] }));
  const visited = new Set();
  const files = new Map();
  const failures = [];
  const foldersWithFiftyRows = [];
  let next = 0;

  async function worker() {
    while (next < queue.length) {
      const folder = queue[next++];
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);

      try {
        const html = await fetchFolder(folder.id);
        let items = parseFolderItems(html);
        if (items.length === 50) {
          if (!driveApiConfigPromise) {
            driveApiConfigPromise = fetchDriveApiPages(folder.id, extractDriveApiKeys(html))
              .then((result) => ({ folderId: folder.id, ...result }));
          }
          const apiConfig = await driveApiConfigPromise;
          if (apiConfig.folderId === folder.id) {
            items = apiConfig.items;
          } else {
            items = (await fetchDriveApiPages(folder.id, [apiConfig.apiKey])).items;
          }
          foldersWithFiftyRows.push(`${folder.id} (${folder.path.join("/") || folder.name}): ${items.length} total`);
        }
        for (const item of items) {
          if (item.type === "folder") {
            if (!ignoredFolders.test(item.name)) {
              queue.push({ ...item, path: [...folder.path, item.name] });
            }
            continue;
          }
          if (isNonBookEntry(item.name, folder.path)) continue;
          const format = item.name.match(bookFormats)?.[1].toLowerCase() ?? item.format;
          if (!supportedFormats.has(format)) continue;
          const title = normalizeBookTitle(item.name.replace(bookFormats, ""));
          const book = {
            id: item.id,
            title,
            category: normalizeBookTitle(folder.path.at(-1) ?? folder.name),
            language: identifyLanguage(folder.path),
            format,
            path: [...folder.path, title]
          };
          const existing = files.get(item.id);
          if (!existing || (existing.language === "unknown" && book.language !== "unknown")) {
            files.set(item.id, book);
          }
        }
      } catch (error) {
        failures.push(`${folder.id} (${folder.path.join("/") || folder.name}): ${error.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: 8 }, worker));

  if (failures.length) {
    throw new Error(`Sinkronisasi dibatalkan; ${failures.length} folder gagal dibaca:\n${failures.join("\n")}`);
  }

  const books = curateCatalogBooks([...files.values()])
    .sort((a, b) => a.title.localeCompare(b.title, "id"))
    .map((book) => ({
      ...book,
      sourceUrl: `https://drive.google.com/file/d/${book.id}/view`,
      previewUrl: `https://drive.google.com/file/d/${book.id}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${book.id}`
    }));

  await writeFile(resolve("src/books.json"), `${JSON.stringify(books, null, 2)}\n`, "utf8");
  console.log(`Katalog disinkronkan: ${books.length} buku dari ${visited.size} folder.`);
  console.log(`Bahasa Indonesia: ${books.filter((book) => book.language === "id").length}`);
  console.log(`Bahasa Arab: ${books.filter((book) => book.language === "ar").length}`);
  console.log(`Bahasa Inggris: ${books.filter((book) => book.language === "en").length}`);
  console.log(`Folder dengan 50 item pada halaman publik: ${foldersWithFiftyRows.length}.`);
  if (foldersWithFiftyRows.length) console.log(foldersWithFiftyRows.join("\n"));
}

await syncCatalog();
