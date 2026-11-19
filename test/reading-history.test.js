import test from "node:test";
import assert from "node:assert/strict";
import { createReadingHistoryStore } from "../src/readingHistory.js";

function createStorage(initialValue = null) {
  const values = new Map(initialValue === null
    ? []
    : [["maktabah-reading-history-v1", initialValue]]);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    }
  };
}

test("opening a known book records it as the most recent reading item", () => {
  const store = createReadingHistoryStore({
    books: [{ id: "fiqh" }, { id: "hadith" }],
    storage: createStorage()
  });

  store.recordOpen({ id: "fiqh" });
  store.recordOpen({ id: "hadith" });

  assert.deepEqual(store.list().map(({ id }) => id), ["hadith", "fiqh"]);
});

test("reopening a book moves it to the front and history keeps only 20 books", () => {
  const books = Array.from({ length: 22 }, (_, index) => ({ id: `book-${index}` }));
  const store = createReadingHistoryStore({ books, storage: createStorage() });
  for (const book of books) store.recordOpen(book);

  store.recordOpen(books[0]);

  assert.equal(store.list().length, 20);
  assert.deepEqual(store.list().slice(0, 2).map(({ id }) => id), ["book-0", "book-21"]);
  assert.equal(store.list().some(({ id }) => id === "book-1"), false);
});

test("history can remove a known book and skips books no longer in the catalog", () => {
  const storage = createStorage(JSON.stringify([
    { id: "fiqh", openedAt: "2026-11-14T10:00:00.000Z" },
    { id: "removed-book", openedAt: "2026-11-14T09:00:00.000Z" }
  ]));
  const store = createReadingHistoryStore({
    books: [{ id: "fiqh" }, { id: "hadith" }],
    storage
  });

  assert.deepEqual(store.list().map(({ id }) => id), ["fiqh"]);
  store.remove("fiqh");
  assert.deepEqual(store.list(), []);
  assert.throws(() => store.recordOpen({ id: "removed-book" }), /tidak terdaftar/u);
});

test("history reports malformed stored JSON and storage write failures", () => {
  assert.throws(
    () => createReadingHistoryStore({
      books: [{ id: "fiqh" }],
      storage: createStorage("{")
    }),
    /Riwayat baca di perangkat tidak dapat dibaca/u
  );

  const storage = createStorage();
  storage.setItem = () => {
    throw new Error("quota");
  };
  const store = createReadingHistoryStore({ books: [{ id: "fiqh" }], storage });
  assert.throws(() => store.recordOpen({ id: "fiqh" }), /tidak dapat disimpan/u);
  assert.deepEqual(store.list(), []);
});
