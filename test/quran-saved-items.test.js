import assert from "node:assert/strict";
import test from "node:test";
import { listSavedItems, setSavedItem } from "../src/savedItems.js";
import { resolveSavedItemPresentation } from "../src/savedItemCatalog.js";
import { createQuranStore } from "../src/quran/storage.js";

function createStorage() {
  const values = new Map();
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

test("Quran catalog save identity uses the stable surah or juz ID", async () => {
  const { getQuranSavedItemIdentity } = await import("../src/quran/catalogView.js");

  assert.deepEqual(
    getQuranSavedItemIdentity("surah", { id: 36 }),
    { type: "quran-surah", id: "36" }
  );
  assert.deepEqual(
    getQuranSavedItemIdentity("juz", { id: 3, juz_number: 4 }),
    { type: "quran-juz", id: "4" }
  );
});

test("Quran ayah bookmarks stay outside the shared catalog count", () => {
  const storage = createStorage();
  const quranStore = createQuranStore({ getStorage: () => storage });

  quranStore.addBookmark("2:255");
  setSavedItem({ type: "quran-surah", id: "2", savedAt: 1 }, true, storage);

  assert.deepEqual(listSavedItems(storage).map(({ type, id }) => [type, id]), [
    ["quran-surah", "2"]
  ]);
  assert.equal(storage.values.has("mk:quran:bookmarks"), true);
});

test("invalid saved Quran IDs remain unavailable instead of becoming links", () => {
  assert.deepEqual(
    resolveSavedItemPresentation({ type: "quran-surah", id: "115" }),
    { title: null, href: null, available: false }
  );
  assert.deepEqual(
    resolveSavedItemPresentation({ type: "quran-juz", id: "31" }),
    { title: null, href: null, available: false }
  );
});
