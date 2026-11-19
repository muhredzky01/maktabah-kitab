import assert from "node:assert/strict";
import test from "node:test";
import {
  allocateVideoStorage,
  allocateKitapAccountStorage,
  BLOB_STORAGE_LIMIT_BYTES,
  mapCourseVideoFiles,
  R2_STORAGE_LIMIT_BYTES
} from "../scripts/video-storage-allocation.js";

test("video allocation keeps total storage inside both free-tier buffers", () => {
  const files = Array.from({ length: 20 }, (_, index) => ({
    id: `lesson-${index + 1}`,
    bytes: 500_000_000
  }));
  const existingBlobBytes = 250_986_628;
  const allocation = allocateVideoStorage(files, { existingBlobBytes });
  const r2Bytes = allocation.r2.reduce((sum, file) => sum + file.bytes, 0);
  const blobBytes = allocation.blob.reduce((sum, file) => sum + file.bytes, existingBlobBytes);

  assert.equal(allocation.r2.length + allocation.blob.length, files.length);
  assert.ok(r2Bytes <= R2_STORAGE_LIMIT_BYTES);
  assert.ok(blobBytes <= BLOB_STORAGE_LIMIT_BYTES);
  assert.ok(blobBytes > 0);
});

test("video allocation leaves all files on R2 when they fit", () => {
  const allocation = allocateVideoStorage(
    [{ id: "small.mp4", bytes: 100 }],
    { existingR2Bytes: 250 }
  );
  assert.equal(allocation.r2.length, 1);
  assert.equal(allocation.blob.length, 0);
});

test("video allocation sends the smallest files to the limited-transfer Blob tier", () => {
  const files = [
    { id: "small.mp4", bytes: 200_000_000 },
    { id: "medium.mp4", bytes: 300_000_000 },
    { id: "large.mp4", bytes: 700_000_000 }
  ];
  const allocation = allocateVideoStorage(files, {
    existingR2Bytes: R2_STORAGE_LIMIT_BYTES - 750_000_000
  });
  assert.deepEqual(allocation.blob.map(({ id }) => id), ["small.mp4", "medium.mp4"]);
});

test("video allocation includes existing Blob data in its free quota", () => {
  const files = Array.from({ length: 20 }, (_, index) => ({
    id: `lesson-${index + 1}`,
    bytes: 500_000_000
  }));
  assert.throws(
    () => allocateVideoStorage(files, { existingBlobBytes: 900_000_000 }),
    /kuota penyimpanan gratis/
  );
});

test("video allocation rejects collections that exceed the combined free storage", () => {
  const files = [{ id: "large.mp4", bytes: R2_STORAGE_LIMIT_BYTES + BLOB_STORAGE_LIMIT_BYTES }];
  assert.throws(
    () => allocateVideoStorage(files, { existingR2Bytes: 1 }),
    /kuota penyimpanan gratis/
  );
});

test("KITAP videos fill the preferred Cloudflare account before using the fallback account", () => {
  const files = [
    { id: "large.mp4", bytes: 8 },
    { id: "small.mp4", bytes: 2 },
    { id: "medium.mp4", bytes: 5 }
  ];
  const allocation = allocateKitapAccountStorage(files, {
    preferredFreeBytes: 7,
    fallbackFreeBytes: 8
  });

  assert.deepEqual(allocation.preferred.map(({ id }) => id), ["small.mp4", "medium.mp4"]);
  assert.deepEqual(allocation.fallback.map(({ id }) => id), ["large.mp4"]);
  assert.equal(allocation.preferredBytes, 7);
  assert.equal(allocation.fallbackBytes, 8);
});

test("KITAP account allocation finds a valid split when small-first packing fragments capacity", () => {
  const files = [
    { id: "largest.mp4", bytes: 5 },
    { id: "large.mp4", bytes: 4 },
    { id: "medium.mp4", bytes: 3 },
    { id: "small.mp4", bytes: 2 }
  ];

  const allocation = allocateKitapAccountStorage(files, {
    preferredFreeBytes: 8,
    fallbackFreeBytes: 6
  });

  assert.deepEqual(allocation.preferred.map(({ id }) => id), ["largest.mp4", "medium.mp4"]);
  assert.deepEqual(allocation.fallback.map(({ id }) => id), ["large.mp4", "small.mp4"]);
});

test("KITAP upload allocation rejects when both free Cloudflare accounts cannot fit every file", () => {
  assert.throws(
    () => allocateKitapAccountStorage(
      [{ id: "large.mp4", bytes: 9 }],
      { preferredFreeBytes: 4, fallbackFreeBytes: 4 }
    ),
    /Kapasitas gratis/
  );
});

test("course file mapping accepts numeric and PELAJARAN-number source names", () => {
  const mapped = mapCourseVideoFiles(
    { id: "awamil", lessons: [{ number: 1 }, { number: 2 }] },
    ["PELAJARAN 1.mp4", "PELAJARAN 2.mp4"]
  );
  assert.deepEqual(mapped.map(({ number, fileName }) => [number, fileName]), [
    [1, "PELAJARAN 1.mp4"],
    [2, "PELAJARAN 2.mp4"]
  ]);
});

test("course file mapping accepts the course prefix used by KITAP source filenames", () => {
  const mapped = mapCourseVideoFiles(
    { id: "alaka", filePrefix: "a", lessons: [{ number: 1 }, { number: 2 }] },
    ["a 2.mp4", "a 1.mp4"]
  );
  assert.deepEqual(mapped.map(({ number, fileName }) => [number, fileName]), [
    [1, "a 1.mp4"],
    [2, "a 2.mp4"]
  ]);
});

test("course file mapping accepts a prefix directly joined to a KITAP lesson number", () => {
  const mapped = mapCourseVideoFiles(
    { id: "nurul-izah", filePrefix: "n", lessons: [{ number: 15 }] },
    ["n15.mp4"]
  );
  assert.deepEqual(mapped, [{ number: 15, fileName: "n15.mp4" }]);
});

test("course file mapping accepts the QUDURI folder prefix", () => {
  const mapped = mapCourseVideoFiles(
    { id: "kuduri-serif", filePrefix: "QUDURI", lessons: [{ number: 1 }] },
    ["QUDURI 1.mp4"]
  );

  assert.deepEqual(mapped, [{ number: 1, fileName: "QUDURI 1.mp4" }]);
});

test("course file mapping rejects missing and unexpected source lesson numbers", () => {
  assert.throws(
    () => mapCourseVideoFiles(
      { id: "kafiyah", lessons: [{ number: 1 }, { number: 3 }] },
      ["1.mp4", "2.mp4"]
    ),
    /hilang 3.*tak terduga 2/
  );
});
