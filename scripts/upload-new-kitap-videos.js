import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { videoCourses } from "../src/videoCourses.js";
import { allocateKitapAccountStorage, mapCourseVideoFiles } from "./video-storage-allocation.js";
import { uploadWithRetry } from "./upload-kitamedia.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.resolve(root, "..", "KITAP");
const manifestPath = path.join(root, "src", "videoCourses.json");
const primary = {
  email: "riskisyahrir01@gmail.com",
  accountId: "6982c448d904f2184aed7d2b151be4b4",
  bucket: "maktabah-kitab-videos-primary",
  config: path.join(root, "workers", "kitap-media-primary", "wrangler.toml"),
  prefix: "kitap-primary",
  baseUrlEnv: "VITE_KITAP_PRIMARY_MEDIA_BASE_URL"
};
const fallback = {
  email: "muhredzky01@gmail.com",
  accountId: "e186cdc35ed63a79d8d5714b1bf2494b",
  bucket: "maktabah-kitab-videos",
  config: path.join(root, "workers", "kitap-media", "wrangler.toml"),
  prefix: "kitap",
  baseUrlEnv: "VITE_KITAP_MEDIA_BASE_URL"
};
const courses = videoCourses.filter(({ id }) => ["kuduri-serif", "talhis"].includes(id));

export function planNewKitapUploads(
  files,
  { preferredFreeBytes = 0, fallbackFreeBytes = 0 } = {}
) {
  const expectedFiles = new Set(
    courses.flatMap(({ id, lessons }) => lessons.map(({ number }) => `${id}-${number}`))
  );
  const expectedMetadata = new Map(
    courses.flatMap(({ id, lessons }) =>
      lessons.map(({ number }) => [`${id}-${number}`, { courseId: id, number }])
    )
  );
  if (!Array.isArray(files) || files.length !== expectedFiles.size) {
    throw new Error(`Ditemukan ${files?.length ?? 0} video baru; diharapkan ${expectedFiles.size}.`);
  }

  const seen = new Set();
  for (const file of files) {
    if (
      !file ||
      typeof file.id !== "string" ||
      !expectedFiles.has(file.id) ||
      seen.has(file.id) ||
      file.courseId !== expectedMetadata.get(file.id).courseId ||
      file.number !== expectedMetadata.get(file.id).number ||
      !Number.isSafeInteger(file.bytes) ||
      file.bytes <= 0 ||
      typeof file.sourcePath !== "string"
    ) {
      throw new Error("Daftar video atau metadata Kuduri dan Talhis tidak valid.");
    }
    seen.add(file.id);
  }

  const allocation = allocateKitapAccountStorage(files, {
    preferredFreeBytes,
    fallbackFreeBytes
  });
  const assignedFiles = [
    ...allocation.preferred.map((file) => ({
      ...file,
      provider: "preferred",
      key: `${primary.prefix}/${file.courseId}/${file.number}.mp4`
    })),
    ...allocation.fallback.map((file) => ({
      ...file,
      provider: "fallback",
      key: `${fallback.prefix}/${file.courseId}/${file.number}.mp4`
    }))
  ];
  return {
    files: assignedFiles,
    totalBytes: allocation.preferredBytes + allocation.fallbackBytes
  };
}

export function assertWranglerAccounts(output, accounts) {
  for (const account of accounts) {
    if (!output.includes(account.email) || !output.includes(account.accountId)) {
      throw new Error(
        `Akun Cloudflare ${account.email} belum terverifikasi di Wrangler.`
      );
    }
  }
}

async function findVideoFiles() {
  const files = [];
  for (const course of courses) {
    const folder = path.join(sourceRoot, course.sourceFolder);
    const names = await readdir(folder);
    const actualVideos = names.filter((name) => name.toLowerCase().endsWith(".mp4"));
    for (const lesson of mapCourseVideoFiles(course, actualVideos)) {
      const sourcePath = path.join(folder, lesson.fileName);
      files.push({
        id: `${course.id}-${lesson.number}`,
        courseId: course.id,
        number: lesson.number,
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

function workerUrl(account) {
  const value = process.env[account.baseUrlEnv];
  if (!value) throw new Error(`${account.baseUrlEnv} belum dikonfigurasi untuk verifikasi media.`);
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error(`${account.baseUrlEnv} harus berupa URL HTTPS Worker yang valid.`);
  }
  return url;
}

async function objectState(file, account) {
  const url = new URL(`/${file.key}`, workerUrl(account));
  const response = await fetch(url, { method: "HEAD" });
  if (response.status === 404) return "missing";
  if (!response.ok) {
    throw new Error(`Tidak dapat memeriksa ${file.key} melalui Worker (HTTP ${response.status}).`);
  }

  if (Number(response.headers.get("content-length")) !== file.bytes) {
    throw new Error(`${file.key} sudah ada dengan ukuran berbeda; tidak akan ditimpa.`);
  }
  return "present";
}

async function upload(file) {
  const account = file.provider === "preferred" ? primary : fallback;
  await runNpx([
    "--yes",
    "wrangler@latest",
    "r2",
    "object",
    "put",
    `${account.bucket}/${file.key}`,
    "--config",
    account.config,
    "--file",
    process.platform === "win32" ? `"${file.sourcePath}"` : file.sourcePath,
    "--content-type",
    "video/mp4",
    "--remote"
  ]);
}

async function main() {
  if (process.env.KITAP_R2_FREE_CAPACITY_CONFIRMED !== "yes") {
    throw new Error("Pastikan sisa kuota R2 gratis kedua akun sudah diverifikasi sebelum upload.");
  }

  const plan = planNewKitapUploads(await findVideoFiles(), {
    preferredFreeBytes: Number(process.env.KITAP_PRIMARY_R2_AVAILABLE_FREE_BYTES),
    fallbackFreeBytes: Number(process.env.KITAP_FALLBACK_R2_AVAILABLE_FREE_BYTES)
  });
  const usedProviders = new Set(plan.files.map(({ provider }) => provider));
  const accounts = [
    ...(usedProviders.has("preferred") ? [primary] : []),
    ...(usedProviders.has("fallback") ? [fallback] : [])
  ];
  const identity = await runNpx(["--yes", "wrangler@latest", "whoami"], { capture: true });
  assertWranglerAccounts(identity, accounts);

  const states = await Promise.all(
    plan.files.map(async (file) => [
      file.id,
      await objectState(file, file.provider === "preferred" ? primary : fallback)
    ])
  );
  const stateById = new Map(states);
  const pending = plan.files.filter(({ id }) => stateById.get(id) === "missing");
  let next = 0;
  let failure;
  let completed = 0;
  async function uploadWorker() {
    while (!failure) {
      const file = pending[next++];
      if (!file) return;
      try {
        await uploadWithRetry(() => upload(file));
        completed += 1;
        console.log(`[${completed}/${pending.length}] ${file.provider}: ${file.id}`);
      } catch (error) {
        failure = error;
      }
    }
  }

  await Promise.all(Array.from({ length: 1 }, () => uploadWorker()));
  if (failure) throw failure;

  for (const file of plan.files) {
    const account = file.provider === "preferred" ? primary : fallback;
    if (await objectState(file, account) !== "present") {
      throw new Error(`Verifikasi gagal untuk ${file.key}.`);
    }
  }

  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const targetCourses = new Map(
    manifest.filter(({ id }) => ["kuduri-serif", "talhis"].includes(id))
      .map((course) => [course.id, course])
  );
  for (const file of plan.files) {
    const course = targetCourses.get(file.courseId);
    if (!course) throw new Error(`Kursus ${file.courseId} tidak ditemukan di manifest.`);
    course.mediaKeys[String(file.number)] = file.key;
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `Selesai: ${plan.files.length} video (${plan.totalBytes} byte) terverifikasi melalui Worker.`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}
