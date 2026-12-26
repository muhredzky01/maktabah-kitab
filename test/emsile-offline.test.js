import test from "node:test";
import assert from "node:assert/strict";

test("Emsile video catalog maps eight supplied recordings to stable media keys", async () => {
  const {
    EMESILE_TOTAL_BYTES,
    emsileVideos,
    filterEmsileVideos,
    getEmsileVideoUrl,
    isEmsileVideoAvailable
  } =
    await import("../src/emsileVideos.js");

  assert.equal(emsileVideos.length, 8);
  assert.equal(EMESILE_TOTAL_BYTES, 250_986_628);
  assert.deepEqual(
    emsileVideos.map(({ id }) => id),
    Array.from({ length: 8 }, (_, index) => `emsile-${index + 1}`)
  );
  assert.deepEqual(
    emsileVideos.map(({ mediaKey }) => mediaKey),
    [
      "videos/emsile-02.mp4",
      "videos/emsile-01.mp4",
      "videos/emsile-04.mp4",
      "videos/emsile-03.mp4",
      "videos/emsile-06.mp4",
      "videos/emsile-05.mp4",
      "videos/emsile-07.mp4",
      "videos/emsile-08.mp4"
    ]
  );
  assert.ok(emsileVideos.every(({ contentStatus, mediaKey }) =>
    contentStatus === "unverified" &&
    /^videos\/emsile-0[1-8]\.mp4$/.test(mediaKey)
  ));
  assert.ok(emsileVideos.every((video) =>
    !isEmsileVideoAvailable(video, getEmsileVideoUrl(video.id, "https://media.example"))
  ));
  assert.equal(
    isEmsileVideoAvailable(
      { ...emsileVideos[0], contentStatus: "available" },
      "https://media.example/videos/emsile-02.mp4"
    ),
    true
  );
  assert.equal(
    getEmsileVideoUrl("emsile-1", "https://media.example"),
    "https://media.example/videos/emsile-02.mp4"
  );
  assert.equal(getEmsileVideoUrl("unknown", "https://media.example"), null);
  assert.deepEqual(
    filterEmsileVideos(emsileVideos, { query: "pelajaran 2" }).map(({ id }) => id),
    ["emsile-2"]
  );
  assert.equal(filterEmsileVideos(emsileVideos, { category: "Emsile" }).length, 8);
});

test("offline video store saves complete video data and reports download progress", async () => {
  const { createOfflineVideoStore } = await import("../src/offlineVideoStore.js");
  const stored = new Map();
  const progress = [];
  const storage = {
    async get(id) { return stored.get(id) ?? null; },
    async listIds() { return [...stored.keys()]; },
    async put(record) { stored.set(record.id, record); },
    async remove(id) { stored.delete(id); }
  };
  const store = createOfflineVideoStore({
    storage,
    mediaBaseUrl: "https://media.example",
    fetchImpl: async () => new Response(new Uint8Array([1, 2, 3, 4]), {
      headers: { "content-length": "4", "content-type": "video/mp4" }
    })
  });
  const video = { id: "emsile-1" };

  await store.save(video, "https://media.example/videos/emsile-02.mp4", {
    onProgress: (progressEvent) => progress.push(progressEvent)
  });

  const saved = await store.get(video.id);
  assert.equal(saved.id, video.id);
  assert.equal(saved.blob.size, 4);
  assert.equal(saved.blob.type, "video/mp4");
  assert.equal(progress.at(-1).loaded, 4);
  assert.equal(progress.at(-1).total, 4);
  assert.deepEqual(await store.listIds(), [video.id]);

  await store.remove(video.id);
  assert.equal(await store.get(video.id), null);
  assert.deepEqual(await store.listIds(), []);
});

test("offline video store does not persist failed or untrusted downloads", async () => {
  const { createOfflineVideoStore } = await import("../src/offlineVideoStore.js");
  const stored = new Map();
  const storage = {
    async get(id) { return stored.get(id) ?? null; },
    async listIds() { return [...stored.keys()]; },
    async put(record) { stored.set(record.id, record); },
    async remove(id) { stored.delete(id); }
  };
  const store = createOfflineVideoStore({
    storage,
    mediaBaseUrl: "https://media.example",
    fetchImpl: async () => new Response("Not found", { status: 404 })
  });

  await assert.rejects(
    store.save({ id: "emsile-1" }, "https://media.example/videos/emsile-02.mp4"),
    /404/
  );
  await assert.rejects(
    store.save({ id: "other-video" }, "https://media.example/videos/other.mp4"),
    /tidak terdaftar/
  );
  await assert.rejects(
    store.save({ id: "emsile-1" }, "https://evil.example/collect"),
    /domain media/
  );
  assert.equal(stored.size, 0);
});

test("offline video store checks available browser quota before buffering the download", async () => {
  const { createOfflineVideoStore } = await import("../src/offlineVideoStore.js");
  const stored = new Map();
  let bodyRead = false;
  const storage = {
    async get(id) { return stored.get(id) ?? null; },
    async listIds() { return [...stored.keys()]; },
    async put(record) { stored.set(record.id, record); },
    async remove(id) { stored.delete(id); }
  };
  const store = createOfflineVideoStore({
    storage,
    mediaBaseUrl: "https://media.example",
    estimateStorage: async () => ({ usage: 8, quota: 10 }),
    fetchImpl: async () => ({
      ok: true,
      headers: new Headers({ "content-length": "4", "content-type": "video/mp4" }),
      body: {
        getReader() {
          bodyRead = true;
          return {
            async read() {
              return { done: true };
            }
          };
        }
      }
    })
  });

  await assert.rejects(
    store.save({ id: "emsile-1" }, "https://media.example/videos/emsile-02.mp4"),
    /Ruang penyimpanan/
  );
  assert.equal(bodyRead, false);
  assert.equal(stored.size, 0);
});

test("offline video store accepts an explicitly registered course source and lists saved sizes", async () => {
  const { createOfflineVideoStore } = await import("../src/offlineVideoStore.js");
  const stored = new Map();
  const storage = {
    async get(id) { return stored.get(id) ?? null; },
    async listIds() { return [...stored.keys()]; },
    async put(record) { stored.set(record.id, record); },
    async remove(id) { stored.delete(id); }
  };
  const videos = [{ id: "izhar-1" }];
  const sourceUrl = "https://kitap-media.example/kitap/izhar/1.mp4";
  const store = createOfflineVideoStore({
    storage,
    videos,
    getVideoUrl: (video) => video.id === "izhar-1" ? sourceUrl : null,
    fetchImpl: async (url) => new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-length": "3", "content-type": "video/mp4" }
    })
  });

  await store.save(videos[0], sourceUrl);
  assert.equal((await store.get("izhar-1")).blob.size, 3);
  assert.deepEqual(
    (await store.listSaved()).map(({ id, sizeBytes }) => [id, sizeBytes]),
    [["izhar-1", 3]]
  );
  await store.remove("izhar-1");
  assert.deepEqual(await store.listSaved(), []);
});
