import test from "node:test";
import assert from "node:assert/strict";
import { createVideoProgressStore } from "../src/videoProgress.js";

function createStorage(initialValue = null) {
  const values = new Map(initialValue === null ? [] : [["maktabah-video-progress-v1", initialValue]]);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    }
  };
}

test("video progress is stored per device and completed lessons leave continue-watching", () => {
  const store = createVideoProgressStore({
    videos: [{ id: "izhar-1" }, { id: "emsile-1" }],
    storage: createStorage()
  });

  store.save({ id: "izhar-1" }, { currentTime: 42, duration: 100 });
  assert.deepEqual(store.list(), [{
    id: "izhar-1",
    currentTime: 42,
    duration: 100,
    completed: false,
    updatedAt: store.list()[0].updatedAt
  }]);

  store.save({ id: "izhar-1" }, {
    currentTime: 100,
    duration: 100,
    completed: true
  });
  assert.equal(store.list()[0].completed, true);
});

test("video progress rejects unknown lessons and invalid playback positions", () => {
  const store = createVideoProgressStore({
    videos: [{ id: "izhar-1" }],
    storage: createStorage()
  });

  assert.throws(
    () => store.save({ id: "missing" }, { currentTime: 1, duration: 5 }),
    /tidak terdaftar/
  );
  assert.throws(
    () => store.save({ id: "izhar-1" }, { currentTime: -1, duration: 5 }),
    /posisi video/
  );
});

test("video history can remove one lesson without clearing the rest", () => {
  const store = createVideoProgressStore({
    videos: [{ id: "izhar-1" }, { id: "kafiyah-2" }],
    storage: createStorage()
  });
  store.save({ id: "izhar-1" }, { currentTime: 42, duration: 100 });
  store.save({ id: "kafiyah-2" }, { currentTime: 15, duration: 27 });

  store.remove("izhar-1");

  assert.deepEqual(store.list().map(({ id }) => id), ["kafiyah-2"]);
});

test("video progress reports corrupt per-device data instead of hiding it", () => {
  const store = createVideoProgressStore({
    videos: [{ id: "izhar-1" }],
    storage: createStorage("{")
  });

  assert.throws(() => store.list(), /Riwayat video di perangkat/);
});
