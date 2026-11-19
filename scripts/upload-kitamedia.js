import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { videoCourses } from "../src/videoCourses.js";
import { mapCourseVideoFiles } from "./video-storage-allocation.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.resolve(root, "..", "KITAP");
const manifestPath = path.join(root, "src", "videoCourses.json");
const targetAccountEmail = "muhredzky01@gmail.com";
const bucketName = "maktabah-kitab-videos";
const kitabcourses = videoCourses.filter(
  ({ id, mediaSource }) => mediaSource === "kitap" && !["kuduri-serif", "talhis"].includes(id)
);

export function assertRequestedWranglerAccount(output) {
  if (!output.toLowerCase().includes(targetAccountEmail)) {
    throw new Error(
      `Wrangler harus terautentikasi sebagai ${targetAccountEmail}. Jalankan npx wrangler login.`
    );
  }
}

export function planKitapUploads(files, availableFreeBytes) {
  const expectedFiles = new Set(
    kitabcourses.flatMap(({ id, lessons }) => lessons.map(({ number }) => `${id}-${number}`))
  );
  if (!Array.isArray(files) || files.length !== expectedFiles.size) {
    throw new Error(`Ditemukan ${files?.length ?? 0} video; diharapkan ${expectedFiles.size}.`);
  }

  const ids = new Set();
  for (const file of files) {
    if (
      !file ||
      typeof file.id !== "string" ||
      !expectedFiles.has(file.id) ||
      ids.has(file.id) ||
      !Number.isSafeInteger(file.bytes) ||
      file.bytes <= 0 ||
      typeof file.sourcePath !== "string"
    ) {
      throw new Error("Daftar video KITAP tidak valid atau memiliki nomor duplikat.");
    }
    ids.add(file.id);
  }
  if (ids.size !== expectedFiles.size) {
    throw new Error("Ada nomor video KITAP yang hilang.");
  }

  const totalBytes = files.reduce((total, file) => total + file.bytes, 0);
  if (!Number.isSafeInteger(availableFreeBytes) || availableFreeBytes < totalBytes) {
    throw new Error(
      `Kapasitas R2 gratis tersisa tidak cukup: perlu ${totalBytes} byte, ` +
      `tersedia ${availableFreeBytes} byte.`
    );
  }

  return { files: [...files], totalBytes };
}

export async function uploadWithRetry(operation, wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      await operation();
      return;
    } catch (error) {
      if (attempt === 4) throw error;
      console.warn(`Upload gagal sementara; mencoba ulang (${attempt}/3).`);
      await wait(1000 * 2 ** (attempt - 1));
    }
  }
}

async function findVideoFiles() {
  const files = [];
  for (const course of kitabcourses) {
    const folder = path.join(sourceRoot, course.sourceFolder);
    const names = await readdir(folder);
    const actualVideos = names.filter((name) => name.toLowerCase().endsWith(".mp4"));
    for (const lesson of mapCourseVideoFiles(course, actualVideos)) {
      const sourcePath = path.join(folder, lesson.fileName);
      files.push({
        id: `${course.id}-${lesson.number}`,
        courseId: course.id,
        number: lesson.number,
        key: `kitap/${course.id}/${lesson.number}.mp4`,
        bytes: (await stat(sourcePath)).size,
        sourcePath
      });
    }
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

async function objectState(key, size, mediaBaseUrl) {
  const response = await fetch(new URL(`/${key}`, mediaBaseUrl), { method: "HEAD" });
  if (response.status === 404) return "missing";
  if (!response.ok) {
    throw new Error(`Tidak dapat memeriksa ${key} melalui Worker (HTTP ${response.status}).`);
  }

  const remoteSize = Number(response.headers.get("content-length"));
  if (remoteSize !== size) {
    throw new Error(`${key} sudah ada dengan ukuran berbeda; tidak akan ditimpa.`);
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
    "video/mp4",
    "--remote"
  ]);
}

async function main() {
  if (process.env.KITAP_R2_FREE_CAPACITY_CONFIRMED !== "yes") {
    throw new Error(
      "Periksa sisa kapasitas R2 gratis akun target di dashboard, lalu set " +
      "KITAP_R2_FREE_CAPACITY_CONFIRMED=yes dan KITAP_R2_AVAILABLE_FREE_BYTES."
    );
  }

  const availableFreeBytes = Number(process.env.KITAP_R2_AVAILABLE_FREE_BYTES);
  const workerUrl = process.env.VITE_KITAP_MEDIA_BASE_URL;
  if (!workerUrl || new URL(workerUrl).protocol !== "https:") {
    throw new Error("VITE_KITAP_MEDIA_BASE_URL harus berisi URL HTTPS Worker KITAP.");
  }

  const files = await findVideoFiles();
  const plan = planKitapUploads(files, availableFreeBytes);
  const identity = await runNpx(["--yes", "wrangler@latest", "whoami"], { capture: true });
  assertRequestedWranglerAccount(identity);
  console.log(
    `Akun target terverifikasi. ${plan.files.length} file asli, ` +
    `${plan.totalBytes} byte; hanya Cloudflare R2.`
  );

  const states = await Promise.all(
    plan.files.map(async (file) => [file.id, await objectState(file.key, file.bytes, workerUrl)])
  );
  const stateById = new Map(states);
  const pending = plan.files.filter(({ id }) => stateById.get(id) === "missing");
  let next = 0;
  let failure;
  async function uploadWorker() {
    while (!failure) {
      const file = pending[next++];
      if (!file) return;
      try {
        await uploadWithRetry(() => upload(file));
        console.log(`R2: ${file.id}`);
      } catch (error) {
        failure = error;
      }
    }
  }

  await Promise.all(Array.from({ length: 2 }, () => uploadWorker()));
  if (failure) throw failure;

  for (const file of plan.files) {
    if (await objectState(file.key, file.bytes, workerUrl) !== "present") {
      throw new Error(`Verifikasi gagal untuk ${file.key}.`);
    }
  }

  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const uploadedCourses = new Map(
    manifest.filter(({ mediaSource }) => mediaSource === "kitap")
      .map((course) => [course.id, course])
  );
  for (const course of uploadedCourses.values()) course.mediaKeys = {};
  for (const file of plan.files) {
    const course = uploadedCourses.get(file.courseId);
    if (!course) throw new Error(`Kursus ${file.courseId} tidak ditemukan di manifest.`);
    course.mediaKeys[String(file.number)] = file.key;
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log("Seluruh objek terverifikasi; manifest KITAP diperbarui.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}
