import assert from "node:assert/strict";
import test from "node:test";
import {
  createMektubatUploadPlan,
  mapWithConcurrency
} from "../scripts/upload-mektubat-kirk-mana.js";

const sampleVolumes = ["cilt-1", "cilt-2", "cilt-3"].map((id, index) => ({
  id,
  sourceFolder: `mektubat cild ${index + 1}`,
  files: [{
    name: "kitap.pdf",
    key: `mektubat-kirk-mana/${id}/0001.pdf`,
    size: 125,
    md5: "a".repeat(32)
  }]
}));

test("Mektubat upload plan totals file bytes and requires enough confirmed capacity", () => {
  const plan = createMektubatUploadPlan(sampleVolumes, 500);
  assert.equal(plan.files.length, 3);
  assert.equal(plan.totalBytes, 375);
  assert.throws(() => createMektubatUploadPlan(sampleVolumes, 300), /tidak cukup/);
});

test("Mektubat upload plan rejects invalid or duplicate object keys", () => {
  const duplicateKeyVolumes = sampleVolumes.map((volume) =>
    volume.id === "cilt-1"
      ? {
          ...volume,
          files: [...volume.files, {
            ...volume.files[0],
            name: "salinan.pdf"
          }]
        }
      : volume
  );
  assert.throws(() => createMektubatUploadPlan(duplicateKeyVolumes, 1000), /kunci R2/);
});

test("Worker preflight mapping keeps a fixed request concurrency", async () => {
  let active = 0;
  let peak = 0;
  const results = await mapWithConcurrency(Array.from({ length: 11 }, (_, index) => index), 3, async (value) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 2));
    active -= 1;
    return value * 2;
  });

  assert.equal(peak, 3);
  assert.deepEqual(results, Array.from({ length: 11 }, (_, index) => index * 2));
});
