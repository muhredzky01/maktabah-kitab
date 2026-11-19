import test from "node:test";
import assert from "node:assert/strict";
import { createDerslerFavoritesStore } from "../src/derslerFavorites.js";

function createStorage(initialValue = null) {
  const values = new Map(initialValue === null
    ? []
    : [["maktabah-dersler-favorites-v1", initialValue]]);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    }
  };
}

test("a Dersler item can be favorited independently of offline storage", () => {
  const storage = createStorage();
  const store = createDerslerFavoritesStore({
    itemIds: ["emsile-1", "mektubat:file-1", "telegram-1"],
    storage
  });

  assert.equal(store.toggle("emsile-1"), true);
  assert.equal(store.has("emsile-1"), true);
  assert.deepEqual(store.list(), ["emsile-1"]);
  assert.equal(storage.getItem("maktabah-dersler-favorites-v1"), '["emsile-1"]');
  assert.equal(store.toggle("emsile-1"), false);
  assert.equal(store.has("emsile-1"), false);
});

test("Dersler favorites reject unknown items and discard stale catalog IDs", () => {
  const store = createDerslerFavoritesStore({
    itemIds: ["emsile-1"],
    storage: createStorage('["emsile-1","removed-course-1"]')
  });

  assert.deepEqual(store.list(), ["emsile-1"]);
  assert.throws(() => store.toggle("removed-course-1"), /tidak terdaftar/u);
  assert.equal(store.has("removed-course-1"), false);
});

test("Dersler favorites report malformed data and storage write failures", () => {
  assert.throws(
    () => createDerslerFavoritesStore({
      itemIds: ["emsile-1"],
      storage: createStorage("{")
    }),
    /Favorit Dersler di perangkat tidak dapat dibaca/u
  );

  const storage = createStorage();
  storage.setItem = () => {
    throw new Error("quota");
  };
  const store = createDerslerFavoritesStore({ itemIds: ["emsile-1"], storage });
  assert.throws(() => store.toggle("emsile-1"), /tidak dapat disimpan/u);
  assert.deepEqual(store.list(), []);
});
