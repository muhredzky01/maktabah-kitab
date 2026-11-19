import test from "node:test";
import assert from "node:assert/strict";
import * as uploadKitap from "../scripts/upload-kitamedia.js";

const { assertRequestedWranglerAccount, planKitapUploads } = uploadKitap;

test("KITAP uploads require all 164 unique source files and confirmed free capacity", () => {
  const files = Array.from({ length: 164 }, (_, index) => ({
    id: `lesson-${index}`,
    bytes: 10,
    sourcePath: `lesson-${index}.mp4`
  }));
  const courses = [
    ["alaka", 12], ["amali", 18], ["isagoci", 14], ["menar", 18],
    ["metni-akaid", 20], ["nurul-izah", 15], ["izhar", 67]
  ];
  let index = 0;
  for (const [courseId, count] of courses) {
    for (let number = 1; number <= count; number += 1) {
      files[index++] = {
        id: `${courseId}-${number}`,
        bytes: 10,
        sourcePath: `${courseId}/${number}.mp4`
      };
    }
  }

  assert.equal(planKitapUploads(files, 1_640).totalBytes, 1_640);
  assert.throws(() => planKitapUploads(files, 1_639), /Kapasitas R2 gratis/);
  assert.throws(() => planKitapUploads(files.slice(1), 2_000), /diharapkan 164/);
});

test("KITAP upload refuses a Wrangler identity other than the requested Cloudflare account", () => {
  assert.doesNotThrow(() =>
    assertRequestedWranglerAccount("Logged in as muhredzky01@gmail.com")
  );
  assert.throws(
    () => assertRequestedWranglerAccount("Logged in as another@example.com"),
    /harus terautentikasi/
  );
});

test("KITAP upload retries transient transfer errors and stops after success", async () => {
  assert.equal(typeof uploadKitap.uploadWithRetry, "function");
  let attempts = 0;
  await uploadKitap.uploadWithRetry(async () => {
    attempts += 1;
    if (attempts < 3) throw new Error("temporary network failure");
  }, async () => {});

  assert.equal(attempts, 3);
});
