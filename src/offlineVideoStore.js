import { emsileVideos, getEmsileVideoUrl } from "./emsileVideos.js";

const DATABASE_NAME = "maktabah-offline-media";
const DATABASE_VERSION = 1;
const STORE_NAME = "videos";

function createIndexedDbStorage(indexedDBApi = globalThis.indexedDB) {
  if (!indexedDBApi) throw new Error("Penyimpanan offline tidak tersedia di browser ini.");

  const database = new Promise((resolve, reject) => {
    const request = indexedDBApi.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("Database offline gagal dibuka."));
    request.onblocked = () => reject(new Error("Database offline sedang dipakai tab lain."));
  });

  function transact(mode, action) {
    return database.then((db) => new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, mode);
      let result;

      try {
        const request = action(transaction.objectStore(STORE_NAME));
        if (request) {
          request.onsuccess = () => {
            result = request.result;
          };
          request.onerror = () => reject(
            request.error ?? new Error("Operasi penyimpanan offline gagal.")
          );
        }
      } catch (error) {
        reject(error);
        return;
      }

      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(
        transaction.error ?? new Error("Transaksi penyimpanan offline gagal.")
      );
      transaction.onabort = () => reject(
        transaction.error ?? new Error("Transaksi penyimpanan offline dibatalkan.")
      );
    }));
  }

  return {
    get: (id) => transact("readonly", (store) => store.get(id)),
    listIds: () => transact("readonly", (store) => store.getAllKeys()),
    put: (record) => transact("readwrite", (store) => store.put(record)),
    remove: (id) => transact("readwrite", (store) => store.delete(id))
  };
}

function readVideoBlob(response, total, onProgress) {
  if (!response.body?.getReader) {
    return response.blob().then((blob) => {
      onProgress?.({ loaded: blob.size, total, percent: total ? 100 : null });
      return blob;
    });
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;

  return new Promise((resolve, reject) => {
    const readNext = () => {
      reader.read().then(({ done, value }) => {
        if (done) {
          resolve(new Blob(chunks, {
            type: response.headers.get("content-type") || "video/mp4"
          }));
          return;
        }

        chunks.push(value);
        loaded += value.byteLength;
        onProgress?.({
          loaded,
          total,
          percent: total ? Math.min(100, Math.round((loaded / total) * 100)) : null
        });
        readNext();
      }).catch(reject);
    };

    readNext();
  });
}

export function createOfflineVideoStore({
  storage = createIndexedDbStorage(),
  fetchImpl = globalThis.fetch,
  estimateStorage = () => globalThis.navigator?.storage?.estimate?.(),
  mediaBaseUrl = "",
  videos = emsileVideos,
  getVideoUrl = (video) => getEmsileVideoUrl(video.id, mediaBaseUrl)
} = {}) {
  if (typeof fetchImpl !== "function") throw new Error("Fitur unduh tidak tersedia.");
  if (!Array.isArray(videos) || typeof getVideoUrl !== "function") {
    throw new Error("Daftar sumber video offline tidak valid.");
  }

  const knownIds = new Set(videos.map(({ id }) => id));

  async function save(video, sourceUrl, { onProgress, signal } = {}) {
    const knownVideo = videos.find(({ id }) => id === video?.id);
    if (!knownVideo) throw new Error("Video tidak terdaftar untuk penyimpanan offline.");

    const expectedUrl = getVideoUrl(knownVideo);
    let parsedExpectedUrl;
    try {
      parsedExpectedUrl = new URL(expectedUrl);
    } catch {
      throw new Error("Sumber video belum tersedia untuk penyimpanan offline.");
    }
    const isLocalDevelopment =
      parsedExpectedUrl.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(parsedExpectedUrl.hostname);
    if (
      (parsedExpectedUrl.protocol !== "https:" && !isLocalDevelopment) ||
      parsedExpectedUrl.username ||
      parsedExpectedUrl.password
    ) {
      throw new Error("Tautan video tidak berasal dari domain media resmi.");
    }
    if (!expectedUrl || sourceUrl !== expectedUrl) {
      throw new Error("Tautan video tidak berasal dari domain media resmi.");
    }

    const existingRecord = await storage.get(knownVideo.id);
    const response = await fetchImpl(expectedUrl, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      signal
    });
    if (!response.ok) throw new Error(`Gagal mengunduh video (${response.status}).`);

    const parsedLength = Number(response.headers.get("content-length"));
    const total = Number.isFinite(parsedLength) && parsedLength > 0 ? parsedLength : null;
    if (total && estimateStorage) {
      const estimate = await estimateStorage();
      const usage = Number(estimate?.usage);
      const quota = Number(estimate?.quota);
      if (
        Number.isFinite(usage) &&
        Number.isFinite(quota) &&
        quota - usage < Math.max(total - Number(existingRecord?.sizeBytes || 0), 0)
      ) {
        throw new Error("Ruang penyimpanan perangkat tidak cukup untuk menyimpan video ini.");
      }
    }

    const blob = await readVideoBlob(response, total, onProgress);
    if (!blob.size) throw new Error("Video yang diterima kosong.");

    const record = {
      id: knownVideo.id,
      blob,
      sizeBytes: blob.size,
      savedAt: new Date().toISOString()
    };
    await storage.put(record);

    return {
      id: record.id,
      sizeBytes: record.sizeBytes,
      savedAt: record.savedAt
    };
  }

  return Object.freeze({
    save,
    async get(videoId) {
      if (!knownIds.has(videoId)) return null;
      return (await storage.get(videoId)) ?? null;
    },
    async listIds() {
      const ids = await storage.listIds();
      return ids.filter((id) => knownIds.has(id));
    },
    async listSaved() {
      const ids = await storage.listIds();
      const records = await Promise.all(
        ids.filter((id) => knownIds.has(id)).map((id) => storage.get(id))
      );
      return records
        .filter(Boolean)
        .map(({ id, sizeBytes, savedAt }) => ({ id, sizeBytes, savedAt }))
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    },
    async remove(videoId) {
      if (!knownIds.has(videoId)) return;
      await storage.remove(videoId);
    }
  });
}
