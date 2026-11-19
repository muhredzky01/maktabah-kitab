import assert from "node:assert/strict";
import test from "node:test";
import {
  assertTargetWranglerAccount,
  createKumpulanKitapUploadPlan
} from "../scripts/upload-kumpulan-kitap.js";

const file = {
  id: "local-aaaaaaaaaaaaaaaaaaaa",
  title: "Kitab contoh",
  fileName: "Kitab contoh.pdf",
  mediaKey: "kumpulan-kitab/aaaaaaaaaaaaaaaaaaaa.pdf",
  bytes: 42,
  md5: "a".repeat(32)
};

test("KUMPULAN KITAP upload plan totals verified file sizes", () => {
  const plan = createKumpulanKitapUploadPlan([file], 100);

  assert.equal(plan.totalBytes, 42);
  assert.deepEqual(plan.files, [{
    key: file.mediaKey,
    name: file.fileName,
    bytes: 42,
    md5: "a".repeat(32)
  }]);
});

test("KUMPULAN KITAP upload plan rejects invalid, duplicate, or over-capacity inputs", () => {
  assert.throws(() => createKumpulanKitapUploadPlan([file, file], 100), /duplikat/);
  assert.throws(() => createKumpulanKitapUploadPlan([file], 41), /tidak cukup/);
  assert.throws(() => createKumpulanKitapUploadPlan([{ ...file, mediaKey: "../outside.pdf" }], 100), /tidak valid/);
  assert.throws(() => createKumpulanKitapUploadPlan([
    { ...file, fileName: "Kitab & command.pdf" }
  ], 100), /tidak valid/);
});

test("KUMPULAN KITAP upload requires the intended Cloudflare account", () => {
  assert.doesNotThrow(() => assertTargetWranglerAccount(
    "Account ID: 3c4a48cd73acaadf961824f929427ba0"
  ));
  assert.throws(() => assertTargetWranglerAccount("Account ID: another-account"), /target/);
});
