const DATABASE_NAME = "maktabah-offline-pdfs";
const DATABASE_VERSION = 1;
const STORE_NAME = "pdfs";

function createIndexedDbStorage(indexedDBApi = globalThis.indexedDB) {
  let databasePromise;

  function getDatabase() {
    if (!indexedDBApi) {
      return Promise.reject(new Error("Penyimpanan offline tidak tersedia di browser ini."));
    }
    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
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
      request.onerror = () => reject(
        request.error ?? new Error("Database offline gagal dibuka.")
      );
      request.onblocked = () => reject(new Error("Database offline sedang dipakai tab lain."));
    });

    databasePromise.catch(() => {
      databasePromise = null;
    });
    return databasePromise;
  }

  function transact(mode, action) {
    return getDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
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

function isTrustedPdfUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function readPdfBlob(response, total, onProgress) {
  if (!response.body?.getReader) {
    return response.blob().then((blob) => {
      onProgress?.({ loaded: blob.size, total, percent: total ? 100 : null });
      return new Blob([blob], { type: "application/pdf" });
    });
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;

  return new Promise((resolve, reject) => {
    const readNext = () => {
      reader.read().then(({ done, value }) => {
        if (done) {
          resolve(new Blob(chunks, { type: "application/pdf" }));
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

function createCapacityCheck(estimateStorage) {
  return async (nextSizeBytes, existingSizeBytes) => {
    if (typeof estimateStorage !== "function" || !nextSizeBytes) return;

    const estimate = await estimateStorage();
    const usage = Number(estimate?.usage);
    const quota = Number(estimate?.quota);
    const additionalBytes = Math.max(nextSizeBytes - existingSizeBytes, 0);
    if (
      Number.isFinite(usage) &&
      Number.isFinite(quota) &&
      quota - usage < additionalBytes
    ) {
      throw new Error("Ruang penyimpanan perangkat tidak cukup untuk menyimpan PDF ini.");
    }
  };
}

export function createOfflinePdfStore({
  sources,
  storage = createIndexedDbStorage(),
  fetchImpl = globalThis.fetch,
  estimateStorage = () => globalThis.navigator?.storage?.estimate?.()
} = {}) {
  if (!Array.isArray(sources)) {
    throw new Error("Daftar sumber PDF offline tidak valid.");
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("Fitur unduh PDF tidak tersedia.");
  }

  const sourceById = new Map();
  for (const source of sources) {
    if (!source?.id || !source.fileName || !isTrustedPdfUrl(source.url)) {
      throw new Error("Daftar sumber PDF offline tidak valid.");
    }
    if (sourceById.has(source.id)) {
      throw new Error(`ID sumber PDF offline duplikat: ${source.id}`);
    }
    sourceById.set(source.id, source);
  }

  const checkCapacity = createCapacityCheck(estimateStorage);

  async function save(sourceId, { onProgress, signal } = {}) {
    const source = sourceById.get(sourceId);
    if (!source) throw new Error("Sumber PDF tidak terdaftar untuk penyimpanan offline.");

    const existingRecord = await storage.get(sourceId);
    const response = await fetchImpl(source.url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      signal
    });
    if (!response.ok || response.status !== 200) {
      throw new Error(`Gagal mengunduh PDF (${response.status}).`);
    }

    const contentType = response.headers.get("content-type")?.split(";")[0].trim();
    if (contentType && contentType !== "application/pdf") {
      throw new Error("Berkas yang diterima bukan PDF.");
    }

    const parsedLength = Number(response.headers.get("content-length"));
    const total = Number.isFinite(parsedLength) && parsedLength > 0
      ? parsedLength
      : Number(source.sizeBytes) || null;
    await checkCapacity(total, Number(existingRecord?.sizeBytes) || 0);

    const blob = await readPdfBlob(response, total, onProgress);
    if (!blob.size) throw new Error("PDF yang diterima kosong.");
    if (source.sizeBytes && blob.size !== source.sizeBytes) {
      throw new Error("Ukuran PDF yang diterima tidak sesuai dengan katalog.");
    }
    if (!total) await checkCapacity(blob.size, Number(existingRecord?.sizeBytes) || 0);

    const record = {
      id: source.id,
      blob,
      sizeBytes: blob.size,
      savedAt: new Date().toISOString()
    };
    await storage.put(record);

    return {
      id: record.id,
      title: source.title,
      fileName: source.fileName,
      sizeBytes: record.sizeBytes,
      savedAt: record.savedAt
    };
  }

  return Object.freeze({
    canSave(sourceId) {
      return sourceById.has(sourceId);
    },
    save,
    async get(sourceId) {
      if (!sourceById.has(sourceId)) return null;
      return (await storage.get(sourceId)) ?? null;
    },
    async listSaved() {
      const ids = await storage.listIds();
      const records = await Promise.all(
        ids.filter((id) => sourceById.has(id)).map((id) => storage.get(id))
      );
      return records
        .filter(Boolean)
        .map(({ id, sizeBytes, savedAt }) => {
          const source = sourceById.get(id);
          return {
            id,
            title: source.title,
            fileName: source.fileName,
            sizeBytes,
            savedAt
          };
        })
        .sort((left, right) => right.savedAt.localeCompare(left.savedAt));
    },
    async remove(sourceId) {
      if (!sourceById.has(sourceId)) return;
      await storage.remove(sourceId);
    }
  });
}
