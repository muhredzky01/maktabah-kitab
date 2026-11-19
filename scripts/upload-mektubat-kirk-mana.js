import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mektubatKirkManaVolumes } from "../src/mektubatKirkMana.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.resolve(
  process.env.MEKTUBAT_KIRK_MANA_SOURCE_DIR || path.join(root, "..", "mektubat kırk mana")
);
const targetAccountEmail = "muhredzky01@gmail.com";
const bucketName = "maktabah-kitab-videos";
const uploadConcurrency = 16;

export function createMektubatUploadPlan(volumes, availableFreeBytes) {
  if (!Array.isArray(volumes) || volumes.length !== 3) {
    throw new Error("Manifest Mektubat harus berisi tiga cilt.");
  }

  const keys = new Set();
  const files = [];
  for (const volume of volumes) {
    if (
      !volume ||
      !/^cilt-[123]$/.test(volume.id) ||
      typeof volume.sourceFolder !== "string" ||
      !volume.sourceFolder ||
      !Array.isArray(volume.files) ||
      volume.files.length === 0
    ) {
      throw new Error("Manifest cilt Mektubat tidak valid.");
    }

    for (const [index, file] of volume.files.entries()) {
      if (
        !file ||
        typeof file.name !== "string" ||
        path.basename(file.name) !== file.name ||
        !file.name.toLowerCase().endsWith(".pdf") ||
        file.key !== `mektubat-kirk-mana/${volume.id}/${String(index + 1).padStart(4, "0")}.pdf` ||
        keys.has(file.key) ||
        !Number.isSafeInteger(file.size) ||
        file.size <= 0 ||
        !/^[a-f\d]{32}$/i.test(file.md5)
      ) {
        throw new Error("Metadata PDF tidak valid atau memiliki kunci R2 duplikat.");
      }

      keys.add(file.key);
      files.push({
        volumeId: volume.id,
        sourceFolder: volume.sourceFolder,
        name: file.name,
        key: file.key,
        bytes: file.size,
        md5: file.md5.toLowerCase()
      });
    }
  }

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

export function assertRequestedWranglerAccount(output) {
  if (!output.toLowerCase().includes(targetAccountEmail)) {
    throw new Error(
      `Wrangler harus terautentikasi sebagai ${targetAccountEmail}. Jalankan npx wrangler login.`
    );
  }
}

export async function mapWithConcurrency(items, concurrency, operation) {
  if (!Array.isArray(items) || !Number.isSafeInteger(concurrency) || concurrency < 1) {
    throw new Error("Batas concurrency harus bilangan bulat positif dan input harus berupa daftar.");
  }

  const results = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await operation(items[index], index);
    }
  }));
  return results;
}

async function findAndVerifySourceFiles(plan) {
  const files = [];
  const expectedNamesByFolder = new Map();
  for (const file of plan.files) {
    const folder = path.join(sourceRoot, file.sourceFolder);
    if (!expectedNamesByFolder.has(folder)) expectedNamesByFolder.set(folder, new Set());
    expectedNamesByFolder.get(folder).add(file.name);
  }

  for (const [folder, expectedNames] of expectedNamesByFolder) {
    const actualNames = (await readdir(folder, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".pdf"))
      .map((entry) => entry.name);
    if (
      actualNames.length !== expectedNames.size ||
      actualNames.some((name) => !expectedNames.has(name))
    ) {
      throw new Error(`Isi PDF sumber berubah atau tidak cocok dengan manifest: ${folder}`);
    }
  }

  for (const file of plan.files) {
    const sourcePath = path.join(sourceRoot, file.sourceFolder, file.name);
    const [fileStat, contents] = await Promise.all([stat(sourcePath), readFile(sourcePath)]);
    const md5 = createHash("md5").update(contents).digest("hex");
    if (!fileStat.isFile() || fileStat.size !== file.bytes || md5 !== file.md5) {
      throw new Error(`Ukuran atau hash PDF sumber tidak cocok: ${sourcePath}`);
    }
    files.push({ ...file, sourcePath });
  }
  return files;
}

function runNpx(args, { capture = false } = {}) {
  return new Promise((resolve, reject) => {
    const command = process.platform === "win32" ? "npx.cmd" : "npx";
    const child = spawn(command, args, {
      cwd: root,
      stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
      shell: process.platform === "win32",
      windowsHide: true
    });
    let output = "";
    if (capture) {
      child.stdout.setEncoding("utf8").on("data", (chunk) => {
        output += chunk;
        process.stdout.write(chunk);
      });
      child.stderr.setEncoding("utf8").on("data", (chunk) => {
        output += chunk;
        process.stderr.write(chunk);
      });
    }
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(`Perintah Wrangler gagal dengan kode ${code}.`));
    });
  });
}

async function verifyRemoteFile(file, mediaBaseUrl) {
  const url = new URL(file.key, `${new URL(mediaBaseUrl).origin}/`);
  const head = await fetch(url, { method: "HEAD" });
  if (head.status === 404) return "missing";
  if (!head.ok) {
    throw new Error(`Tidak dapat memeriksa ${file.key} melalui Worker (HTTP ${head.status}).`);
  }

  const remoteSize = Number(head.headers.get("content-length"));
  if (remoteSize !== file.bytes) {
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
  if (!response.ok || !response.body) {
    throw new Error(`Tidak dapat memverifikasi hash ${file.key} melalui Worker.`);
  }
  const hash = createHash("md5");
  let downloadedBytes = 0;
  for await (const chunk of response.body) {
    hash.update(chunk);
    downloadedBytes += chunk.length;
  }
  if (downloadedBytes !== file.bytes || hash.digest("hex") !== file.md5) {
    throw new Error(`${file.key} sudah ada dengan hash berbeda; tidak akan ditimpa.`);
  }
  return "present";
}

async function upload(file) {
  await runNpx([
    "--yes",
    "wrangler@latest",
    "r2",
    "object",
    "put",
    `${bucketName}/${file.key}`,
    "--file",
    process.platform === "win32" ? `"${file.sourcePath}"` : file.sourcePath,
    "--content-type",
    "application/pdf",
    "--remote"
  ]);
}

async function main() {
  if (process.env.KITAP_R2_FREE_CAPACITY_CONFIRMED !== "yes") {
    throw new Error(
      "Periksa kapasitas R2 gratis akun target di dashboard, lalu set " +
      "KITAP_R2_FREE_CAPACITY_CONFIRMED=yes dan KITAP_R2_AVAILABLE_FREE_BYTES."
    );
  }

  const availableFreeBytes = Number(process.env.KITAP_R2_AVAILABLE_FREE_BYTES);
  const mediaBaseUrl = process.env.VITE_KITAP_MEDIA_BASE_URL;
  if (!mediaBaseUrl || new URL(mediaBaseUrl).protocol !== "https:") {
    throw new Error("VITE_KITAP_MEDIA_BASE_URL harus berisi URL HTTPS Worker KITAP.");
  }

  const plan = createMektubatUploadPlan(mektubatKirkManaVolumes, availableFreeBytes);
  const files = await findAndVerifySourceFiles(plan);
  const identity = await runNpx(["--yes", "wrangler@latest", "whoami"], { capture: true });
  assertRequestedWranglerAccount(identity);
  console.log(
    `Akun target terverifikasi. ${files.length} PDF cocok dengan manifest, ` +
    `${plan.totalBytes} byte; penyimpanan Cloudflare R2.`
  );

  const states = await mapWithConcurrency(files, uploadConcurrency, async (file) => {
    try {
      return [file.key, await verifyRemoteFile(file, mediaBaseUrl)];
    } catch (error) {
      throw new Error(`Pemeriksaan ${file.key} melalui Worker gagal: ${error.message}`, {
        cause: error
      });
    }
  });
  const stateByKey = new Map(states);
  const pending = files.filter(({ key }) => stateByKey.get(key) === "missing");
  let next = 0;
  let failure;
  async function uploadWorker() {
    while (!failure) {
      const file = pending[next++];
      if (!file) return;
      try {
        await upload(file);
        console.log(`R2: ${file.key}`);
      } catch (error) {
        failure = error;
      }
    }
  }

  await Promise.all(Array.from({ length: uploadConcurrency }, () => uploadWorker()));
  if (failure) throw failure;

  await mapWithConcurrency(files, uploadConcurrency, async (file) => {
    try {
      if (await verifyRemoteFile(file, mediaBaseUrl) !== "present") {
        throw new Error("objek belum ada setelah upload");
      }
    } catch (error) {
      throw new Error(`Verifikasi ${file.key} melalui Worker gagal: ${error.message}`, {
        cause: error
      });
    }
  });
  console.log(`Selesai: ${files.length} PDF diverifikasi melalui Worker.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}
