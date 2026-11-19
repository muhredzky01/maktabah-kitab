const STORAGE_KEY = "maktabah-video-progress-v1";

export function createVideoProgressStore({
  videos,
  storage = globalThis.localStorage
} = {}) {
  if (!Array.isArray(videos)) throw new Error("Daftar video untuk riwayat tidak valid.");
  if (
    !storage ||
    typeof storage.getItem !== "function" ||
    typeof storage.setItem !== "function"
  ) {
    throw new Error("Riwayat video tidak tersedia di penyimpanan perangkat ini.");
  }

  const knownIds = new Set(videos.map(({ id }) => id).filter((id) => typeof id === "string"));

  function readRecords() {
    let records;
    try {
      const saved = storage.getItem(STORAGE_KEY);
      records = saved === null ? [] : JSON.parse(saved);
    } catch (error) {
      throw new Error("Riwayat video di perangkat tidak dapat dibaca.", { cause: error });
    }

    if (
      !Array.isArray(records) ||
      records.some((record) =>
        !record ||
        !knownIds.has(record.id) ||
        !Number.isFinite(record.currentTime) ||
        record.currentTime < 0 ||
        !Number.isFinite(record.duration) ||
        record.duration <= 0 ||
        typeof record.completed !== "boolean" ||
        typeof record.updatedAt !== "string" ||
        !Number.isFinite(Date.parse(record.updatedAt))
      )
    ) {
      throw new Error("Riwayat video di perangkat memiliki format yang tidak valid.");
    }
    return records;
  }

  return Object.freeze({
    list() {
      return readRecords().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    get(videoId) {
      return readRecords().find(({ id }) => id === videoId) ?? null;
    },
    save(video, { currentTime, duration, completed = false } = {}) {
      if (!knownIds.has(video?.id)) {
        throw new Error("Video tidak terdaftar untuk penyimpanan riwayat.");
      }
      if (
        !Number.isFinite(currentTime) ||
        currentTime < 0 ||
        !Number.isFinite(duration) ||
        duration <= 0 ||
        typeof completed !== "boolean"
      ) {
        throw new Error("posisi video untuk disimpan tidak valid.");
      }

      const record = {
        id: video.id,
        currentTime: Math.min(currentTime, duration),
        duration,
        completed,
        updatedAt: new Date().toISOString()
      };
      const records = readRecords().filter(({ id }) => id !== video.id);
      storage.setItem(STORAGE_KEY, JSON.stringify([...records, record]));
      return record;
    },
    remove(videoId) {
      if (!knownIds.has(videoId)) return;
      storage.setItem(
        STORAGE_KEY,
        JSON.stringify(readRecords().filter(({ id }) => id !== videoId))
      );
    }
  });
}
