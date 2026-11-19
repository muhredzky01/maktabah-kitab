import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchPublicVideoFolderItems,
  matchVideoFiles,
  syncVideoCourses
} from "../scripts/sync-drive-videos.js";
import { videoCourses } from "../src/videoCourses.js";

function createDriveItems(course) {
  const localOnlyNumbers = new Set(
    Object.keys(course.mediaSourceOverrides ?? {}).map(Number)
  );
  return course.lessonNumbers.filter((number) => !localOnlyNumbers.has(number)).map((number) => ({
    id: `file-${course.id}-${number}`,
    name: `${number}.mp4`,
    type: "file",
    format: "mp4"
  }));
}

test("video sync maps Drive MP4s while preserving the separately hosted Kafiyah lesson 55", () => {
  const kafiyah = videoCourses[0];
  const matched = matchVideoFiles(kafiyah, createDriveItems(kafiyah));

  assert.equal(Object.keys(matched).length, 74);
  assert.equal(matched["54"], "file-kafiyah-54");
  assert.equal(matched["55"], undefined);
  assert.equal(matched["56"], "file-kafiyah-56");
  assert.equal(matched["75"], "file-kafiyah-75");
});

test("video sync rejects missing, duplicate, and unexpected lesson filenames", () => {
  const kafiyah = videoCourses[0];
  const items = createDriveItems(kafiyah);

  assert.throws(() => matchVideoFiles(kafiyah, items.slice(1)), /hilang.*1/i);
  assert.throws(
    () => matchVideoFiles(kafiyah, [...items, items[0]]),
    /duplikat.*1/i
  );
  assert.throws(
    () => matchVideoFiles(kafiyah, [...items, {
      id: "file-kafiyah-55",
      name: "55.mp4",
      type: "file",
      format: "mp4"
    }]),
    /tidak diharapkan.*55/i
  );
});

test("video sync writes the manifest once only after all four folders validate", async () => {
  let writeCount = 0;
  let writtenManifest;
  const folderIds = Object.fromEntries(
    videoCourses.map(({ id }) => [id, `folder-${id}`])
  );

  const manifest = await syncVideoCourses({
    folderIds,
    fetchFolderItems: async (folderId) => {
      const course = videoCourses.find(({ id }) => folderId === `folder-${id}`);
      return createDriveItems(course);
    },
    writeManifest: async (courses) => {
      writeCount += 1;
      writtenManifest = courses;
    }
  });

  assert.equal(writeCount, 1);
  assert.equal(manifest.reduce((count, course) => count + Object.keys(course.fileIds).length, 0), 140);
  assert.equal(manifest.find(({ id }) => id === "kafiyah").mediaKeys["55"], "kitap-third/kafiyah/55.mp4");
  assert.equal(manifest.find(({ id }) => id === "kafiyah").mediaSourceOverrides["55"], "kitap-third");
  assert.deepEqual(writtenManifest, manifest);
});

test("video sync does not write when a folder ID is missing or a listing fails", async () => {
  let writeCount = 0;
  const validFolderIds = Object.fromEntries(
    videoCourses.map(({ id }) => [id, `folder-${id}`])
  );
  const writeManifest = async () => { writeCount += 1; };
  const fetchFolderItems = async (folderId) => {
    const course = videoCourses.find(({ id }) => folderId === `folder-${id}`);
    return createDriveItems(course);
  };

  await assert.rejects(
    syncVideoCourses({
      folderIds: { ...validFolderIds, bina: "" },
      fetchFolderItems,
      writeManifest
    }),
    /ID folder Drive untuk Bina/i
  );
  assert.equal(writeCount, 0);

  await assert.rejects(
    syncVideoCourses({
      folderIds: validFolderIds,
      fetchFolderItems: async (folderId) => {
        if (folderId === "folder-bina") throw new Error("Drive unavailable");
        return fetchFolderItems(folderId);
      },
      writeManifest
    }),
    /Drive unavailable/
  );
  assert.equal(writeCount, 0);
});

test("public folder loading follows Drive pagination beyond the first 50 MP4 rows", async () => {
  const apiKey = `AIza${"A".repeat(32)}`;
  const htmlRows = Array.from({ length: 50 }, (_, index) =>
    `<div data-id="html-${index + 1}" jsname="vtaz5c" data-tooltip="${index + 1}.mp4 MP4"></div>`
  ).join("");
  const cursors = [];
  const pages = [
    [
      Array.from({ length: 50 }, (_, index) => [
        `api-${index + 1}`,
        ["folder-kafiyah"],
        `${index + 1}.mp4`,
        "video/mp4"
      ]),
      "page-two",
      [2, 5]
    ],
    [[["api-51", ["folder-kafiyah"], "51.mp4", "video/mp4"], ["api-52", ["folder-kafiyah"], "52.mp4", "video/mp4"]], "", [2, 5]]
  ];

  const items = await fetchPublicVideoFolderItems(
    "folder-kafiyah",
    async (url, options) => {
      if (url.startsWith("https://drive.google.com/drive/folders/")) {
        return { ok: true, text: async () => `${apiKey}${htmlRows}` };
      }

      const request = JSON.parse(options.body);
      cursors.push(request[1][1]);
      return { ok: true, json: async () => pages.shift() };
    }
  );

  assert.equal(items.length, 52);
  assert.deepEqual(cursors, ["", "page-two"]);
  assert.equal(items.at(-1).name, "52.mp4");
});
