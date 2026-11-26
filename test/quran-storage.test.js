import assert from "node:assert/strict";
import test from "node:test";
import { createQuranStore } from "../src/quran/storage.js";

function createStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    }
  };
}

test("Quran reading position and settings persist under namespaced keys", () => {
  const storage = createStorage();
  const store = createQuranStore({ getStorage: () => storage });

  assert.equal(store.writeLastRead({ surah: 2, ayah: 255 }), true);
  assert.deepEqual(store.readLastRead(), {
    surah: 2,
    ayah: 255,
    ts: store.readLastRead().ts
  });
  assert.equal(typeof store.readLastRead().ts, "string");
  assert.equal(store.writeSettings({ arabSize: "L", showTranslation: false, transSize: "L" }), true);
  assert.deepEqual(store.readSettings(), { arabSize: "L", showTranslation: false, transSize: "L" });
  assert.deepEqual([...storage.values.keys()].sort(), [
    "mk:quran:lastRead",
    "mk:quran:settings"
  ]);
});

test("Quran guest state rejects invalid reading positions and drops non-preference data", () => {
  const storage = createStorage();
  const store = createQuranStore({ getStorage: () => storage });

  assert.throws(() => store.writeLastRead({ surah: 115, ayah: 1 }), /tidak valid/u);
  assert.throws(() => store.writeLastRead({ surah: 2, ayah: 0 }), /tidak valid/u);
  assert.equal(store.readLastRead(), null);
  assert.equal(store.writeSettings({
    arabSize: "XL",
    transSize: "S",
    showTranslation: true,
    arabicText: "must not persist"
  }), true);
  assert.deepEqual(store.readSettings(), { arabSize: "XL", transSize: "S", showTranslation: true });
  assert.doesNotMatch(storage.values.get("mk:quran:settings"), /must not persist/u);
});

test("Quran guest state remains usable and reports failures when storage is unavailable", () => {
  const errors = [];
  const store = createQuranStore({
    getStorage() {
      throw new Error("storage blocked");
    },
    onStorageError(error) {
      errors.push(error);
    }
  });

  assert.equal(store.writeLastRead({ surah: 36, ayah: 1 }), false);
  assert.deepEqual(store.readLastRead(), { surah: 36, ayah: 1, ts: store.readLastRead().ts });
  assert.ok(errors.length > 0);
});

test("Quran reading history can be cleared back to the initial state", () => {
  const storage = createStorage();
  const store = createQuranStore({ getStorage: () => storage });

  assert.equal(store.writeLastRead({ surah: 2, ayah: 255 }), true);
  assert.equal(store.writeMushafPage(604), true);
  assert.equal(store.clearReadingHistory(), true);
  assert.equal(store.readLastRead(), null);
  assert.equal(store.readMushafPage(), 1);
  assert.equal(storage.values.has("mk:quran:lastRead"), false);
  assert.equal(storage.values.has("mk:quran:mushafPage"), false);
});

test("Quran guest state handles malformed persisted JSON without crashing", () => {
  const storage = createStorage();
  storage.values.set("mk:quran:lastRead", "{");
  const errors = [];
  const store = createQuranStore({
    getStorage: () => storage,
    onStorageError(error) {
      errors.push(error);
    }
  });

  assert.equal(store.readLastRead(), null);
  assert.ok(errors.length > 0);
});

test("Quran guest state reports storage read and write failures", () => {
  const errors = [];
  const storage = {
    getItem() {
      throw new Error("read denied");
    },
    setItem() {
      throw new Error("write denied");
    }
  };
  const store = createQuranStore({
    getStorage: () => storage,
    onStorageError(error) {
      errors.push(error);
    }
  });

  assert.equal(store.writeLastRead({ surah: 36, ayah: 1 }), false);
  assert.deepEqual(store.readLastRead(), { surah: 36, ayah: 1, ts: store.readLastRead().ts });
  assert.ok(errors.length >= 2);
});

test("Quran bookmarks persist only valid keys without verse text", () => {
  const storage = createStorage();
  const store = createQuranStore({ getStorage: () => storage });

  assert.equal(store.isBookmarked("2:255"), false);
  assert.equal(store.addBookmark("2:255"), true);
  assert.equal(store.isBookmarked("2:255"), true);
  assert.equal(store.readBookmarks().length, 1);
  assert.equal(store.readBookmarks()[0].key, "2:255");
  assert.equal(typeof store.readBookmarks()[0].ts, "string");

  // Re-adding same bookmark does not duplicate
  assert.equal(store.addBookmark("2:255"), true);
  assert.equal(store.readBookmarks().length, 1);

  // Rejects invalid keys
  assert.throws(() => store.addBookmark("invalid"), /tidak valid/u);
  assert.throws(() => store.addBookmark("115:1"), /tidak valid/u);

  // Removing bookmark
  assert.equal(store.removeBookmark("2:255"), true);
  assert.equal(store.isBookmarked("2:255"), false);
  assert.equal(store.readBookmarks().length, 0);

  // Verify storage key and that no Quran text was stored
  assert.equal(storage.values.has("mk:quran:bookmarks"), true);
  assert.doesNotMatch(storage.values.get("mk:quran:bookmarks"), /text|ayat|ayah/u);
});

test("Quran settings ignore retired audio preferences", () => {
  const storage = createStorage();
  const store = createQuranStore({ getStorage: () => storage });

  assert.equal(store.writeSettings({ reciterId: 7 }), true);
  assert.equal(store.readSettings().reciterId, undefined);
});