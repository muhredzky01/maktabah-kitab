import assert from "node:assert/strict";
import test from "node:test";

const storageKey = "maktabah-saved-items-v1";

function createStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    inspect(key) {
      return values.get(key) ?? null;
    }
  };
}

async function loadStore() {
  const store = await import("../src/savedItems.js").catch(() => null);
  assert.ok(store, "src/savedItems.js should provide the saved-item store");
  return store;
}

test("saved items start as an empty list without writing storage", async () => {
  const { listSavedItems } = await loadStore();
  const storage = createStorage();

  assert.deepEqual(listSavedItems(storage), []);
  assert.equal(storage.inspect(storageKey), null);
});

test("saved item reads reject malformed JSON, unsupported versions, and storage failures", async () => {
  const { listSavedItems } = await loadStore();

  assert.throws(
    () => listSavedItems(createStorage({ [storageKey]: "{" })),
    /Item tersimpan di perangkat tidak dapat dibaca/u
  );
  assert.throws(
    () => listSavedItems(createStorage({
      [storageKey]: JSON.stringify({ version: 2, items: [] })
    })),
    /format yang tidak valid/u
  );
  assert.throws(
    () => listSavedItems({ getItem() { throw new Error("blocked"); } }),
    /Item tersimpan di perangkat tidak dapat dibaca/u
  );
});

test("saved records distinguish equal IDs from different catalog types", async () => {
  const { isSavedItem, listSavedItems, setSavedItem } = await loadStore();
  const storage = createStorage();

  setSavedItem({ type: "book", id: "42", savedAt: 1 }, true, storage);
  setSavedItem({ type: "quran-surah", id: "42", savedAt: 2 }, true, storage);

  assert.deepEqual(
    listSavedItems(storage).map(({ type, id }) => [type, id]),
    [["book", "42"], ["quran-surah", "42"]]
  );
  assert.equal(isSavedItem("book", "42", storage), true);
  assert.equal(isSavedItem("quran-juz", "42", storage), false);
});

test("saving the same item twice is idempotent and removing it twice stays empty", async () => {
  const { listSavedItems, setSavedItem } = await loadStore();
  const storage = createStorage();
  const first = { type: "book", id: "42", savedAt: 1 };

  setSavedItem(first, true, storage);
  setSavedItem({ ...first, savedAt: 2 }, true, storage);
  assert.deepEqual(listSavedItems(storage), [first]);

  setSavedItem(first, false, storage);
  assert.deepEqual(setSavedItem(first, false, storage), []);
});

test("saved items reject unsupported types, empty IDs, and invalid timestamps", async () => {
  const { setSavedItem } = await loadStore();
  const storage = createStorage();

  assert.throws(
    () => setSavedItem({ type: "quran-ayah", id: "1", savedAt: 1 }, true, storage),
    /Jenis atau ID item tersimpan tidak valid/u
  );
  assert.throws(
    () => setSavedItem({ type: "book", id: " ", savedAt: 1 }, true, storage),
    /Jenis atau ID item tersimpan tidak valid/u
  );
  assert.throws(
    () => setSavedItem({ type: "book", id: "42", savedAt: Number.NaN }, true, storage),
    /Waktu penyimpanan item tidak valid/u
  );
});

test("legacy import merges typed items without changing the source record", async () => {
  const { importLegacySavedItems, listSavedItems } = await loadStore();
  const oldFavorites = JSON.stringify(["42"]);
  const storage = createStorage({ "maktabah-favorites": oldFavorites });

  importLegacySavedItems([{ type: "book", id: "42", savedAt: 1 }], storage);

  assert.deepEqual(listSavedItems(storage), [{ type: "book", id: "42", savedAt: 1 }]);
  assert.equal(storage.inspect("maktabah-favorites"), oldFavorites);
});

test("legacy import deduplicates repeated items in the same import", async () => {
  const { importLegacySavedItems, listSavedItems } = await loadStore();
  const storage = createStorage();
  const duplicate = { type: "book", id: "42", savedAt: 1 };

  assert.deepEqual(importLegacySavedItems([duplicate, duplicate], storage), [duplicate]);
  assert.deepEqual(listSavedItems(storage), [duplicate]);
});

test("saved item writes report storage errors", async () => {
  const { setSavedItem } = await loadStore();
  const storage = createStorage();
  storage.setItem = () => {
    throw new Error("quota");
  };

  assert.throws(
    () => setSavedItem({ type: "book", id: "42", savedAt: 1 }, true, storage),
    /Item tersimpan tidak dapat disimpan di perangkat ini/u
  );
});
