import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { uploadWithRetry } from "./upload-kitamedia.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.resolve(
  process.env.KUMPULAN_KITAP_SOURCE_DIR || path.join(root, "..", "KUMPULAN KITAP")
);
const targetAccountId = "3c4a48cd73acaadf961824f929427ba0";
const bucketName = "maktabah-kitab-videos-third";
const mediaBaseUrl = "https://maktabah-kitab-media-third.maktabahkitab.workers.dev";
const uploadConcurrency = 8;
const excludedSourceNames = new Set(["Kamus Turki enson.pdf"]);

export function createKumpulanKitapUploadPlan(catalog, availableFreeBytes) {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    throw new Error("Manifest KUMPULAN KITAP kosong atau tidak valid.");
  }

  const keys = new Set();
  const files = catalog.map((book) => {
    if (
      !book ||
      typeof book.title !== "string" ||
      typeof book.fileName !== "string" ||
      path.basename(book.fileName) !== book.fileName ||
      /[&|<>^%!`$"]/.test(book.fileName) ||
      !book.fileName.toLowerCase().endsWith(".pdf") ||
      !/^local-[a-f\d]{20}$/i.test(book.id) ||
      book.mediaKey !== `kumpulan-kitab/${book.id.slice(6)}.pdf` ||
      keys.has(book.mediaKey) ||
      !Number.isSafeInteger(book.bytes) ||
      book.bytes <= 0 ||
      !/^[a-f\d]{32}$/i.test(book.md5)
    ) {
      throw new Error("Metadata PDF tidak valid atau memiliki kunci R2 duplikat.");
    }

    keys.add(book.mediaKey);
    return {
      key: book.mediaKey,
      name: book.fileName,
      bytes: book.bytes,
      md5: book.md5.toLowerCase()
    };
  });

  const totalBytes = files.reduce((total, file) => total + file.bytes, 0);
  if (
    !Number.isSafeInteger(totalBytes) ||
    !Number.isSafeInteger(availableFreeBytes) ||
    availableFreeBytes < totalBytes
  ) {
    throw new Error(
      `Kapasitas R2 gratis tersisa tidak cukup: perlu ${totalBytes} byte, ` +
      `tersedia ${availableFreeBytes} byte.`
    );
  }

  return { files, totalBytes };
}

export function assertTargetWranglerAccount(output) {
  if (!output.includes(targetAccountId)) {
    throw new Error(`Wrangler tidak terhubung ke akun Cloudflare target ${targetAccountId}.`);
  }
}

async function mapWithConcurrency(items, operation) {
  const results = new Array(items.length);
  let nextIndex = 0;
  await Promise.all(Array.from({ length: Math.min(uploadConcurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await operation(items[index], index);
    }
  }));
  return results;
}

function runWrangler(args, capture = false) {
  return new Promise((resolve, reject) => {
    const command = process.platform === "win32" ? "npx.cmd" : "npx";
    const child = spawn(command, ["--yes", "wrangler@latest", ...args], {
      cwd: root,
      stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
      shell: process.platform === "win32",
      windowsHide: true
    });
    let output = "";
    if (capture) {
      for (const stream of [child.stdout, child.stderr]) {
        stream.setEncoding("utf8").on("data", (chunk) => {
          output += chunk;
        });
      }
    }
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(`Perintah Wrangler gagal dengan kode ${code}.`));
    });
  });
}

async function hashFile(filePath) {
  const hash = createHash("md5");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

async function verifySources(files) {
  const sourceNames = (await readdir(sourceRoot, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".pdf"))
    .map((entry) => entry.name);
  const expectedNames = new Set([
    ...files.map(({ name }) => name),
    ...excludedSourceNames
  ]);
  if (
    sourceNames.length !== expectedNames.size ||
    sourceNames.some((name) => !expectedNames.has(name))
  ) {
    throw new Error(
      `Isi sumber berubah: manifest memuat ${expectedNames.size} PDF, ` +
      `folder berisi ${sourceNames.length} PDF.`
    );
  }

  return mapWithConcurrency(files, async (file) => {
    const sourcePath = path.join(sourceRoot, file.name);
    const fileStat = await stat(sourcePath);
    if (!fileStat.isFile() || fileStat.size !== file.bytes || await hashFile(sourcePath) !== file.md5) {
      throw new Error(`Ukuran atau hash PDF sumber tidak cocok: ${sourcePath}`);
    }
    return { ...file, sourcePath };
  });
}

async function verifyRemoteFile(file) {
  const url = new URL(file.key, `${mediaBaseUrl}/`);
  const head = await fetch(url, { method: "HEAD" });
  if (head.status === 404) return "missing";
  if (!head.ok) throw new Error(`Worker gagal memeriksa ${file.key} (HTTP ${head.status}).`);
  if (Number(head.headers.get("content-length")) !== file.bytes) {
    throw new Error(`${file.key} sudah ada dengan ukuran berbeda; tidak akan ditimpa.`);
  }

  const etag = (head.headers.get("etag") || "").replace(/^W\//, "").replace(/^"|"$/g, "");
  if (/^[a-f\d]{32}$/i.test(etag)) {
    if (etag.toLowerCase() !== file.md5) {
      throw new Error(`${file.key} sudah ada dengan hash berbeda; tidak akan ditimpa.`);
    }
    return "present";
  }

  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Worker tidak dapat membaca ${file.key}.`);
  const hash = createHash("md5");
  let bytes = 0;
  for await (const chunk of response.body) {
    hash.update(chunk);
    bytes += chunk.length;
  }
  if (bytes !== file.bytes || hash.digest("hex") !== file.md5) {
    throw new Error(`${file.key} sudah ada dengan hash berbeda; tidak akan ditimpa.`);
  }
  return "present";
}

async function upload(file) {
  await runWrangler([
    "r2", "object", "put", `${bucketName}/${file.key}`,
    "--file", `"${file.sourcePath}"`,
    "--content-type", "application/pdf",
    "--remote"
  ]);
}

async function main() {
  if (process.env.KITAP_R2_FREE_CAPACITY_CONFIRMED !== "yes") {
    throw new Error(
      "Periksa kapasitas R2 gratis akun target, lalu set " +
      "KITAP_R2_FREE_CAPACITY_CONFIRMED=yes dan KITAP_R2_AVAILABLE_FREE_BYTES."
    );
  }
  const availableFreeBytes = Number(process.env.KITAP_R2_AVAILABLE_FREE_BYTES);
  const catalog = JSON.parse(await readFile(path.join(root, "src", "kumpulanKitap.json"), "utf8"));
  const plan = createKumpulanKitapUploadPlan(catalog, availableFreeBytes);
  assertTargetWranglerAccount(await runWrangler(["whoami"], true));
  const files = await verifySources(plan.files);
  console.log(
    `Akun target terverifikasi. ${files.length} PDF cocok dengan manifest, ` +
    `${plan.totalBytes} byte; penyimpanan Cloudflare R2.`
  );

  const states = await mapWithConcurrency(files, verifyRemoteFile);
  const pending = files.filter((_, index) => states[index] === "missing");
  await mapWithConcurrency(pending, async (file, index) => {
    await uploadWithRetry(() => upload(file));
    if (index % 10 === 0) console.log(`Diunggah ${index + 1}/${pending.length}: ${file.key}`);
  });
  await mapWithConcurrency(files, async (file) => {
    if (await verifyRemoteFile(file) !== "present") {
      throw new Error(`Berkas belum tersedia setelah upload: ${file.key}`);
    }
  });
  console.log(`Selesai: ${files.length} PDF terverifikasi melalui Worker.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}
