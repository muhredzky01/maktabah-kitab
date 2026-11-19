import assert from "node:assert/strict";
import test from "node:test";
import { books } from "../src/data.js";
import { KITAP_THIRD_MEDIA_BASE_URL } from "../src/mediaConfig.js";
import { mektubatKirkManaVolumes } from "../src/mektubatKirkMana.js";

async function loadFeature(path) {
  try {
    return await import(path);
  } catch (error) {
    assert.fail(`Expected ${path} to load; received ${error.message}`);
  }
}

function createStorage({ put } = {}) {
  const records = new Map();
  return {
    records,
    async get(id) {
      return records.get(id) ?? null;
    },
    async listIds() {
      return [...records.keys()];
    },
    async put(record) {
      if (put) await put(record);
      records.set(record.id, record);
    },
    async remove(id) {
      records.delete(id);
    }
  };
}

function createPdfResponse(bytes = [37, 80, 68, 70], status = 200) {
  return new Response(new Uint8Array(bytes), {
    status,
    headers: {
      "content-type": "application/pdf",
      "content-length": String(bytes.length)
    }
  });
}

test("offline PDF registry includes supported cloud books and Mektubat, never Drive books", async () => {
  const { createOfflinePdfSources, getOfflinePdfSources } = await loadFeature("../src/offlinePdfSources.js");
  const sources = getOfflinePdfSources(books, {
    catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
    mektubatMediaBaseUrl: "https://media.example"
  });

  assert.equal(sources.length, 787);
  assert.equal(sources.filter(({ id }) => id.startsWith("local-")).length, 308);
  assert.equal(sources.filter(({ id }) => id.startsWith("mektubat:")).length, 479);
  assert.equal(new Set(sources.map(({ id }) => id)).size, sources.length);
  assert.ok(sources.every(({ url }) => url.startsWith("https://")));
  assert.ok(sources.every(({ url }) => !url.includes("drive.google.com")));

  const catalogBook = sources.find(({ id }) => id === "local-fc794bda0c02214aa811");
  assert.equal(
    catalogBook.url,
    "https://maktabah-kitab-media-third.maktabahkitab.workers.dev/kumpulan-kitab/fc794bda0c02214aa811.pdf"
  );
  assert.equal(catalogBook.fileName, "Ahter-i Kebir.pdf");

  const mektubatPdf = sources.find(({ id }) =>
    id === "mektubat:mektubat-kirk-mana/cilt-1/0001.pdf"
  );
  assert.equal(mektubatPdf.url, "https://media.example/mektubat-kirk-mana/cilt-1/0001.pdf");
  assert.equal(mektubatPdf.fileName, "1.pdf");
  assert.equal(mektubatKirkManaVolumes.flatMap(({ files }) => files).length, 479);
  assert.equal(createOfflinePdfSources({
    books: [],
    catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
    mektubatMediaBaseUrl: "https://media.example"
  }).length, 479);
});

test("offline PDF registry rejects catalog URLs that do not match their media key", async () => {
  const { getOfflinePdfSources } = await loadFeature("../src/offlinePdfSources.js");
  const firstCloudBook = books.find(({ mediaKey }) => mediaKey);
  const alteredBooks = books.map((book) =>
    book.id === firstCloudBook.id
      ? { ...book, previewUrl: "https://drive.google.com/invalid.pdf" }
      : book
  );
  const sources = getOfflinePdfSources(alteredBooks, {
    catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
    mektubatMediaBaseUrl: "https://media.example"
  });

  assert.equal(sources.some(({ id }) => id === firstCloudBook.id), false);
  assert.equal(sources.length, 786);
});

test("offline PDF store persists a complete response and reports progress", async () => {
  const { createOfflinePdfStore } = await loadFeature("../src/offlinePdfStore.js");
  const source = {
    id: "local-book",
    title: "Test kitab",
    fileName: "test.pdf",
    url: "https://media.example/test.pdf"
  };
  const storage = createStorage();
  const progress = [];
  const store = createOfflinePdfStore({
    sources: [source],
    storage,
    fetchImpl: async (url, options) => {
      assert.equal(url, source.url);
      assert.equal(options.credentials, "omit");
      assert.equal(options.mode, "cors");
      return createPdfResponse();
    },
    estimateStorage: async () => ({ usage: 0, quota: 100 })
  });

  assert.equal(store.canSave(source.id), true);
  await store.save(source.id, { onProgress: (value) => progress.push(value) });
  const record = await store.get(source.id);

  assert.equal(record.blob.size, 4);
  assert.equal(record.blob.type, "application/pdf");
  assert.equal(record.sizeBytes, 4);
  assert.equal(progress.at(-1).percent, 100);
  assert.deepEqual(await store.listSaved(), [{
    id: source.id,
    title: source.title,
    fileName: source.fileName,
    sizeBytes: 4,
    savedAt: record.savedAt
  }]);

  await store.remove(source.id);
  assert.equal(await store.get(source.id), null);
});

test("offline PDF store rejects unregistered and failed or empty PDF responses", async () => {
  const { createOfflinePdfStore } = await loadFeature("../src/offlinePdfStore.js");
  const source = {
    id: "cloud-book",
    title: "Cloud kitab",
    fileName: "cloud.pdf",
    url: "https://media.example/cloud.pdf"
  };
  const storage = createStorage();
  const store = createOfflinePdfStore({
    sources: [source],
    storage,
    fetchImpl: async () => createPdfResponse([], 403)
  });

  assert.equal(store.canSave("drive-book"), false);
  await assert.rejects(store.save("drive-book"), /not registered|unavailable|tidak terdaftar/i);
  await assert.rejects(store.save(source.id), /403/);
  assert.equal(storage.records.has(source.id), false);

  const emptyStore = createOfflinePdfStore({
    sources: [source],
    storage,
    fetchImpl: async () => createPdfResponse([])
  });
  await assert.rejects(emptyStore.save(source.id), /empty|kosong/i);
  assert.equal(storage.records.has(source.id), false);
});

test("offline PDF store refuses a save that exceeds known browser quota", async () => {
  const { createOfflinePdfStore } = await loadFeature("../src/offlinePdfStore.js");
  const source = {
    id: "large-book",
    title: "Kitab besar",
    fileName: "large.pdf",
    url: "https://media.example/large.pdf"
  };
  const storage = createStorage();
  const store = createOfflinePdfStore({
    sources: [source],
    storage,
    fetchImpl: async () => createPdfResponse(),
    estimateStorage: async () => ({ usage: 98, quota: 100 })
  });

  await assert.rejects(store.save(source.id), /space|storage|penyimpanan|quota/i);
  assert.equal(storage.records.has(source.id), false);
});

test("offline PDF store reports persistence failures and leaves no saved record", async () => {
  const { createOfflinePdfStore } = await loadFeature("../src/offlinePdfStore.js");
  const source = {
    id: "write-failure",
    title: "Write failure",
    fileName: "failure.pdf",
    url: "https://media.example/failure.pdf"
  };
  const storage = createStorage({
    put: async () => {
      throw new Error("IndexedDB write failed");
    }
  });
  const store = createOfflinePdfStore({
    sources: [source],
    storage,
    fetchImpl: async () => createPdfResponse(),
    estimateStorage: async () => ({ usage: 0, quota: 100 })
  });

  await assert.rejects(store.save(source.id), /IndexedDB write failed/);
  assert.equal(storage.records.has(source.id), false);
});
