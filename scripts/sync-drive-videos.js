import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  extractDriveApiKeys,
  fetchDriveApiPages,
  parseFolderItems
} from "../src/driveCatalog.js";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectDirectory = resolve(scriptDirectory, "..");
const folderConfigPath = resolve(scriptDirectory, "videoCourseFolders.json");
const manifestPath = resolve(projectDirectory, "src/videoCourses.json");
const driveIdPattern = /^[a-zA-Z0-9_-]+$/;

export async function fetchPublicVideoFolderItems(folderId, fetchImpl = fetch) {
  if (typeof folderId !== "string" || !driveIdPattern.test(folderId)) {
    throw new TypeError("ID folder Google Drive tidak valid.");
  }

  const response = await fetchImpl(
    `https://drive.google.com/drive/folders/${folderId}`,
    { signal: AbortSignal.timeout(25_000) }
  );
  if (!response.ok) throw new Error(`Google Drive folder HTTP ${response.status}`);

  const html = await response.text();
  const items = parseFolderItems(html);
  if (items.length !== 50) return items;

  return (await fetchDriveApiPages(folderId, extractDriveApiKeys(html), fetchImpl)).items;
}

export function matchVideoFiles(course, driveItems) {
  const localOnlyNumbers = new Set(
    Object.keys(course.mediaSourceOverrides ?? {}).map(Number)
  );
  const expectedNumbers = new Set(
    course.lessonNumbers.filter((number) => !localOnlyNumbers.has(number))
  );
  const matched = new Map();

  for (const item of driveItems) {
    if (item.type !== "file" && item.type !== "folder") continue;
    if (!/\.mp4$/i.test(item.name)) continue;

    const numberMatch = item.name.match(/^(\d+)\.mp4$/i);
    if (!numberMatch) {
      throw new Error(`${course.title}: nama video tidak sesuai format nomor.mp4 (${item.name}).`);
    }

    const number = Number(numberMatch[1]);
    if (!expectedNumbers.has(number)) {
      throw new Error(`${course.title}: nomor pelajaran tidak diharapkan (${number}).`);
    }
    if (matched.has(number)) {
      throw new Error(`${course.title}: nomor pelajaran duplikat (${number}).`);
    }
    if (item.type !== "file") {
      throw new Error(`${course.title}: ${item.name} bukan file video.`);
    }
    if (typeof item.id !== "string" || !driveIdPattern.test(item.id)) {
      throw new Error(`${course.title}: ID Drive tidak valid untuk ${item.name}.`);
    }

    matched.set(number, item.id);
  }

  const missingNumbers = [...expectedNumbers].filter((number) => !matched.has(number));
  if (missingNumbers.length) {
    throw new Error(
      `${course.title}: video hilang untuk nomor pelajaran ${missingNumbers.join(", ")}.`
    );
  }

  return Object.fromEntries(
    [...matched.entries()].sort(([left], [right]) => left - right)
  );
}

export async function syncVideoCourses({
  folderIds,
  fetchFolderItems = fetchPublicVideoFolderItems,
  writeManifest,
  courses
}) {
  const sourceCourses = courses ?? JSON.parse(
    await readFile(manifestPath, "utf8")
  );
  const driveCourses = sourceCourses.filter((course) => course.mediaSource !== "kitap");
  if (typeof writeManifest !== "function") {
    throw new TypeError("Fungsi penulis manifest harus disediakan.");
  }

  for (const course of driveCourses) {
    const folderId = folderIds?.[course.id];
    if (typeof folderId !== "string" || !driveIdPattern.test(folderId)) {
      throw new Error(`ID folder Drive untuk ${course.title} belum valid.`);
    }
  }

  const syncedCourses = [];
  for (const course of driveCourses) {
    const driveFolderId = folderIds[course.id];
    const driveItems = await fetchFolderItems(driveFolderId);
    const fileIds = matchVideoFiles(course, driveItems);
    syncedCourses.push({ ...course, driveFolderId, fileIds });
  }

  await writeManifest(syncedCourses);
  return syncedCourses;
}

async function writeManifestAtomically(courses) {
  const temporaryPath = `${manifestPath}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(courses, null, 2)}\n`, "utf8");
  await rename(temporaryPath, manifestPath);
}

async function runSync() {
  const folderIds = JSON.parse(await readFile(folderConfigPath, "utf8"));
  const courses = await syncVideoCourses({
    folderIds,
    writeManifest: writeManifestAtomically
  });
  const count = courses.reduce((total, course) => total + Object.keys(course.fileIds).length, 0);
  console.log(`Video Drive tersinkronisasi: ${count} pelajaran dari ${courses.length} kelas.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runSync().catch((error) => {
    console.error(`Sinkronisasi video dibatalkan: ${error.message}`);
    process.exitCode = 1;
  });
}
