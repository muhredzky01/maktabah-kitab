import assert from "node:assert/strict";
import test from "node:test";
import { listSavedItems, setSavedItem } from "../src/savedItems.js";
import { createDerslerFavoritesStore } from "../src/derslerFavorites.js";
import { createVideoProgressStore } from "../src/videoProgress.js";

function createStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

test("Dersler item IDs distinguish video, PDF, and collection records", async () => {
  const { getDerslerSavedItemId } = await import("../src/derslerSavedItems.js");

  assert.equal(getDerslerSavedItemId("video", "lesson-1"), "video:lesson-1");
  assert.equal(getDerslerSavedItemId("pdf", "lesson-1"), "pdf:lesson-1");
  assert.equal(getDerslerSavedItemId("collection", "lesson-1"), "collection:lesson-1");
  assert.throws(() => getDerslerSavedItemId("offline", "lesson-1"), /Jenis materi Dersler/u);
});

test("legacy Dersler favorites remain saved after typed import", async () => {
  const { importLegacyDerslerFavorites } = await import("../src/derslerSavedItems.js");
  const storage = createStorage({
    "maktabah-dersler-favorites-v1": JSON.stringify(["lesson-1", "mektubat:file-1"])
  });
  const legacyStore = createDerslerFavoritesStore({
    itemIds: ["lesson-1", "mektubat:file-1"],
    storage
  });

  const records = importLegacyDerslerFavorites(legacyStore.list(), {
    videoIds: ["lesson-1"],
    pdfKeys: ["file-1"],
    collectionIds: [],
    savedAt: 1
  }, storage);

  assert.deepEqual(records.map(({ id }) => id), ["video:lesson-1", "pdf:file-1"]);
  assert.equal(
    storage.values.get("maktabah-dersler-favorites-v1"),
    JSON.stringify(["lesson-1", "mektubat:file-1"])
  );
  assert.equal(listSavedItems(storage).length, 2);
});

test("legacy Dersler favorites with colliding IDs are not imported ambiguously", async () => {
  const { importLegacyDerslerFavorites } = await import("../src/derslerSavedItems.js");

  assert.throws(() => importLegacyDerslerFavorites(["shared-id"], {
    videoIds: ["shared-id"],
    pdfKeys: [],
    collectionIds: ["shared-id"],
    savedAt: 1
  }, createStorage()), /ambigu/u);
});

test("legacy Dersler import rejects malformed source IDs before writing", async () => {
  const { importLegacyDerslerFavorites } = await import("../src/derslerSavedItems.js");
  const storage = createStorage();

  assert.throws(() => importLegacyDerslerFavorites([null], {
    videoIds: [],
    pdfKeys: [],
    collectionIds: [],
    savedAt: 1
  }, storage), /favorit Dersler lama tidak valid/u);
  assert.equal(storage.values.has("maktabah-saved-items-v1"), false);
});

test("video progress does not affect the shared catalog saved count", () => {
  const storage = createStorage();
  const progress = createVideoProgressStore({
    videos: [{ id: "lesson-1" }],
    storage
  });

  progress.save({ id: "lesson-1" }, { currentTime: 30, duration: 100 });

  assert.equal(listSavedItems(storage).length, 0);
  setSavedItem({ type: "dersler-item", id: "video:lesson-1", savedAt: 1 }, true, storage);
  assert.equal(listSavedItems(storage).length, 1);
});
