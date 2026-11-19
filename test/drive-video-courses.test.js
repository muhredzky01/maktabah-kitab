import assert from "node:assert/strict";
import test from "node:test";
import {
  filterVideoLessons,
  getVideoDownloadUrl,
  getVideoMediaUrl,
  getVideoPreviewUrl,
  videoCourses
} from "../src/videoCourses.js";

test("course manifest includes all supplied videos and preserves Kafiyah source numbering", () => {
  const expectedCounts = new Map([
    ["kafiyah", 75],
    ["awamil", 17],
    ["maksud", 29],
    ["bina", 20],
    ["alaka", 12],
    ["amali", 18],
    ["isagoci", 14],
    ["menar", 18],
    ["metni-akaid", 20],
    ["nurul-izah", 15],
    ["izhar", 67],
    ["kuduri-serif", 22],
    ["talhis", 33]
  ]);
  const lessons = videoCourses.flatMap((course) => course.lessons);
  const kafiyahNumbers = new Set(
    videoCourses.find(({ id }) => id === "kafiyah").lessons.map(({ number }) => number)
  );

  assert.equal(lessons.length, 360);
  assert.deepEqual(
    videoCourses.map(({ id, lessons: courseLessons }) => [id, courseLessons.length]),
    [...expectedCounts]
  );
  assert.ok(kafiyahNumbers.has(54));
  assert.equal(kafiyahNumbers.has(55), true);
  assert.ok(kafiyahNumbers.has(56));
  assert.ok(kafiyahNumbers.has(75));

  const kitabLessons = lessons.filter(({ mediaSource }) => mediaSource === "kitap");
  assert.equal(kitabLessons.length, 219);
  assert.ok(kitabLessons.every(({ courseId, number, mediaKey, fileName }) =>
    (!mediaKey || [
      `kitap/${courseId}/${number}.mp4`,
      `kitap-primary/${courseId}/${number}.mp4`
    ].includes(mediaKey)) &&
    /^\d+\.mp4$/.test(fileName)
  ));

  const blobLesson = lessons.find(({ blobUrl }) => blobUrl);
  assert.ok(blobLesson);
  assert.equal(getVideoDownloadUrl(blobLesson, ""), blobLesson.blobDownloadUrl);
});

test("Kafiyah lesson 55 resolves through the third-account Worker", () => {
  const lesson = videoCourses
    .find(({ id }) => id === "kafiyah")
    .lessons.find(({ number }) => number === 55);
  const thirdAccountWorker = "https://maktabah-kitab-media-third.example.workers.dev";

  assert.equal(lesson.mediaSource, "kitap-third");
  assert.equal(lesson.mediaKey, "kitap-third/kafiyah/55.mp4");
  assert.equal(
    getVideoMediaUrl(lesson, "", "", "", thirdAccountWorker),
    `${thirdAccountWorker}/kitap-third/kafiyah/55.mp4`
  );
  assert.equal(
    getVideoDownloadUrl(lesson, "", "", "", thirdAccountWorker),
    `${thirdAccountWorker}/kitap-third/kafiyah/55.mp4?download=1`
  );
});

test("course search finds a numbered lesson and its category without renumbering", () => {
  const lessons = videoCourses.flatMap((course) =>
    course.lessons.map((lesson) => ({ ...lesson, category: course.title }))
  );

  assert.deepEqual(
    filterVideoLessons(lessons, { query: " KAFIYAH Pelajaran 56 " })
      .map(({ id }) => id),
    ["kafiyah-56"]
  );
  assert.deepEqual(
    filterVideoLessons(lessons, { category: "Bina" })
      .map(({ id }) => id),
    Array.from({ length: 20 }, (_, index) => `bina-${index + 1}`)
  );
});

test("Drive preview URLs require a valid configured file ID", () => {
  assert.equal(
    getVideoPreviewUrl({ fileId: "1aB_c-123" }),
    "https://drive.google.com/file/d/1aB_c-123/preview"
  );
  assert.equal(getVideoPreviewUrl({ fileId: null }), null);
  assert.equal(getVideoPreviewUrl({ fileId: "bad/id" }), null);
});

test("course media URLs resolve only to the configured Worker or public Vercel Blob", () => {
  assert.equal(
    getVideoMediaUrl(
      { mediaKey: "courses/bina/1.mp4" },
      "https://maktabah-emsile-media.example.workers.dev"
    ),
    "https://maktabah-emsile-media.example.workers.dev/courses/bina/1.mp4"
  );
  assert.equal(
    getVideoMediaUrl(
      { blobUrl: "https://store.public.blob.vercel-storage.com/bina-2.mp4" },
      ""
    ),
    "https://store.public.blob.vercel-storage.com/bina-2.mp4"
  );
  assert.equal(
    getVideoMediaUrl({ blobUrl: "https://attacker.example/video.mp4" }, ""),
    null
  );
  assert.equal(
    getVideoDownloadUrl(
      {
        blobUrl: "https://store.public.blob.vercel-storage.com/bina-2.mp4",
        blobDownloadUrl: "https://store.public.blob.vercel-storage.com/bina-2.mp4?download=1"
      },
      ""
    ),
    "https://store.public.blob.vercel-storage.com/bina-2.mp4?download=1"
  );
  assert.equal(
    getVideoDownloadUrl(
      { mediaKey: "courses/bina/1.mp4" },
      "https://maktabah-emsile-media.example.workers.dev"
    ),
    "https://maktabah-emsile-media.example.workers.dev/courses/bina/1.mp4?download=1"
  );
  assert.equal(
    getVideoMediaUrl(
      { mediaKey: "../secret.mp4" },
      "https://maktabah-emsile-media.example.workers.dev"
    ),
    null
  );
});

test("KITAP videos resolve only through the dedicated Cloudflare Worker", () => {
  const lesson = {
    mediaSource: "kitap",
    mediaKey: "kitap/alaka/1.mp4"
  };
  const courseWorker = "https://maktabah-emsile-media.example.workers.dev";
  const kitapWorker = "https://maktabah-kitab-media.example.workers.dev";

  assert.equal(
    getVideoMediaUrl(lesson, courseWorker, kitapWorker),
    "https://maktabah-kitab-media.example.workers.dev/kitap/alaka/1.mp4"
  );
  assert.equal(
    getVideoDownloadUrl(lesson, courseWorker, kitapWorker),
    "https://maktabah-kitab-media.example.workers.dev/kitap/alaka/1.mp4?download=1"
  );
  assert.equal(getVideoMediaUrl(lesson, courseWorker), null);
});

test("new KITAP lessons use the Worker belonging to the account that stores each video", () => {
  const courseWorker = "https://maktabah-emsile-media.example.workers.dev";
  const existingKitapWorker = "https://maktabah-kitab-media.example.workers.dev";
  const preferredAccountWorker = "https://maktabah-kitab-primary.example.workers.dev";
  const primaryLesson = {
    mediaSource: "kitap",
    mediaKey: "kitap-primary/talhis/1.mp4"
  };
  const overflowLesson = {
    mediaSource: "kitap",
    mediaKey: "kitap/kuduri-serif/1.mp4"
  };

  assert.equal(
    getVideoMediaUrl(
      primaryLesson,
      courseWorker,
      existingKitapWorker,
      preferredAccountWorker
    ),
    "https://maktabah-kitab-primary.example.workers.dev/kitap-primary/talhis/1.mp4"
  );
  assert.equal(
    getVideoDownloadUrl(
      primaryLesson,
      courseWorker,
      existingKitapWorker,
      preferredAccountWorker
    ),
    "https://maktabah-kitab-primary.example.workers.dev/kitap-primary/talhis/1.mp4?download=1"
  );
  assert.equal(
    getVideoMediaUrl(
      overflowLesson,
      courseWorker,
      existingKitapWorker,
      preferredAccountWorker
    ),
    "https://maktabah-kitab-media.example.workers.dev/kitap/kuduri-serif/1.mp4"
  );
});
