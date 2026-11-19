import assert from "node:assert/strict";
import test from "node:test";
import { videoCourses } from "../src/videoCourses.js";
import { planNewKitapUploads } from "../scripts/upload-new-kitap-videos.js";

const courses = videoCourses.filter(({ id }) => ["kuduri-serif", "talhis"].includes(id));
const files = courses.flatMap((course) =>
  course.lessons.map((lesson) => ({
    id: lesson.id,
    courseId: course.id,
    number: lesson.number,
    bytes: 100,
    sourcePath: `${course.sourceFolder}/${lesson.number}.mp4`
  }))
);

test("new KITAP upload plan includes every Kuduri and Talhis source once on the preferred account", () => {
  const plan = planNewKitapUploads(files, {
    preferredFreeBytes: 10_000,
    fallbackFreeBytes: 1_000
  });

  assert.equal(plan.files.length, 55);
  assert.ok(plan.files.every(({ provider, key }) =>
    provider === "preferred" && key.startsWith("kitap-primary/")
  ));
});

test("new KITAP upload plan refuses collections exceeding both verified free capacities", () => {
  assert.throws(
    () => planNewKitapUploads(files, {
      preferredFreeBytes: 3_000,
      fallbackFreeBytes: 2_000
    }),
    /Kapasitas gratis Cloudflare/
  );
});

test("new KITAP upload plan rejects source metadata that does not match each lesson ID", () => {
  const mismatchedFiles = files.map((file, index) =>
    index === 0 ? { ...file, courseId: "talhis" } : file
  );
  assert.throws(
    () => planNewKitapUploads(mismatchedFiles, {
      preferredFreeBytes: 10_000,
      fallbackFreeBytes: 1_000
    }),
    /metadata/
  );
});
