import { createReadStream } from "node:fs";
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { put } from "@vercel/blob";
import { EMESILE_TOTAL_BYTES } from "../src/emsileVideos.js";
import { videoCourses } from "../src/videoCourses.js";
import {
  allocateVideoStorage,
  mapCourseVideoFiles
} from "./video-storage-allocation.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.resolve(root, "..");
const bucket = "maktabah-course-videos";
const sourceFolders = {
  kafiyah: "KAFIYAH",
  awamil: "AWAMIL",
  maksud: "MAKSUD",
  bina: "BINA"
};
const manifestPath = path.join(root, "src", "videoCourses.json");
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function runNpx(args) {
  return new Promise((resolve, reject) => {
    const command = process.platform === "win32" ? "npx.cmd" : "npx";
    const child = spawn(command, args, {
      cwd: root,
      stdio: "inherit",
      shell: process.platform === "win32",
      windowsHide: true
    });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Perintah ${args[1]} gagal dengan kode ${code}.`));
    });
  });
}

async function findVideoFiles() {
  const files = [];
  for (const course of videoCourses) {
    const folder = path.join(sourceRoot, sourceFolders[course.id]);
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

async function upload(file, provider) {
  const key = `courses/${file.courseId}/${file.number}.mp4`;
  if (provider === "r2") {
    await runNpx([
      "--yes",
      "wrangler@latest",
      "r2",
      "object",
      "put",
      `${bucket}/${key}`,
      "--file",
      process.platform === "win32" ? `"${file.sourcePath}"` : file.sourcePath,
      "--content-type",
      "video/mp4",
      "--remote"
    ]);
    return { ...file, provider, key };
  }

  const blob = await put(
    `course-videos/${file.courseId}/${file.number}.mp4`,
    createReadStream(file.sourcePath),
    {
      access: "public",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "video/mp4",
      token: process.env.BLOB_READ_WRITE_TOKEN
    }
  );
  return { ...file, provider, url: blob.url, downloadUrl: blob.downloadUrl };
}

async function uploadWithRetry(file, provider) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await upload(file, provider);
    } catch (error) {
      if (attempt === 3) throw error;
      console.warn(`Unggah ${file.id} gagal; mencoba lagi (${attempt}/2).`);
      await delay(attempt * 2_000);
    }
  }
}

async function r2ObjectExists(key, mediaBaseUrl) {
  const response = await fetch(new URL(`/${key}`, mediaBaseUrl), { method: "HEAD" });
  if (response.status === 404) return false;
  if (!response.ok) {
    throw new Error(`Tidak dapat memeriksa ${key} di R2 (HTTP ${response.status}).`);
  }
  return true;
}

async function main() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN belum tersedia. Sambungkan Blob store Vercel ke proyek, " +
      "lalu jalankan `npx vercel env pull .env.local`."
    );
  }
  const mediaBaseUrl = process.env.VITE_COURSE_MEDIA_BASE_URL;
  if (!mediaBaseUrl || new URL(mediaBaseUrl).protocol !== "https:") {
    throw new Error("VITE_COURSE_MEDIA_BASE_URL harus berisi URL HTTPS Worker yang sudah dideploy.");
  }

  const files = await findVideoFiles();
  if (files.length !== 140) throw new Error(`Ditemukan ${files.length} video; diharapkan 140.`);
  const allocation = allocateVideoStorage(files, {
    existingBlobBytes: EMESILE_TOTAL_BYTES
  });
  const assignments = new Map([
    ...allocation.r2.map((file) => [file.id, { ...file, provider: "r2" }]),
    ...allocation.blob.map((file) => [file.id, { ...file, provider: "blob" }])
  ]);
  const bytesFor = (items) => items.reduce((sum, file) => sum + file.bytes, 0);
  console.log(
    `Unggah ${files.length} video asli: ${allocation.r2.length} ke R2 ` +
    `(${bytesFor(allocation.r2)} byte), ${allocation.blob.length} ke Vercel Blob ` +
    `(${bytesFor(allocation.blob)} byte).`
  );

  const uploads = [];
  let next = 0;
  let failure;
  let completed = 0;
  async function uploadWorker() {
    while (!failure) {
      const index = next++;
      if (index >= files.length) return;
      const file = files[index];
      const assignment = assignments.get(file.id);
      try {
        const key = `courses/${file.courseId}/${file.number}.mp4`;
        const alreadyUploaded =
          assignment.provider === "r2" && await r2ObjectExists(key, mediaBaseUrl);
        if (alreadyUploaded) {
          uploads[index] = { ...file, provider: "r2", key };
        } else {
          uploads[index] = await uploadWithRetry(file, assignment.provider);
        }
        completed += 1;
        console.log(
          `[${completed}/${files.length}] ${alreadyUploaded ? "r2 (sudah ada)" : assignment.provider}: ${file.id}`
        );
      } catch (error) {
        failure = error;
      }
    }
  }

  await Promise.all(Array.from({ length: 3 }, () => uploadWorker()));
  if (failure) throw failure;

  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const course of manifest) {
    course.mediaKeys = {};
    course.blobUrls = {};
    course.blobDownloadUrls = {};
  }
  for (const uploaded of uploads) {
    const course = manifest.find(({ id }) => id === uploaded.courseId);
    const number = String(uploaded.number);
    if (uploaded.provider === "r2") {
      course.mediaKeys[number] = uploaded.key;
    } else {
      course.blobUrls[number] = uploaded.url;
      course.blobDownloadUrls[number] = uploaded.downloadUrl;
    }
  }

  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log("Semua unggahan selesai; manifest sumber video berhasil diperbarui.");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
