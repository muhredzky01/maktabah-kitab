const STORAGE_KEY = "maktabah-reading-history-v1";
const MAX_RECORDS = 20;

export function createReadingHistoryStore({
  books,
  storage = globalThis.localStorage
} = {}) {
  if (!Array.isArray(books)) throw new Error("Daftar kitab untuk riwayat baca tidak valid.");
  if (
    !storage ||
    typeof storage.getItem !== "function" ||
    typeof storage.setItem !== "function"
  ) {
    throw new Error("Riwayat baca tidak tersedia di penyimpanan perangkat ini.");
  }

  const knownIds = new Set(books.map(({ id }) => id).filter((id) => typeof id === "string"));

  function readRecords() {
    let records;
    try {
      const saved = storage.getItem(STORAGE_KEY);
      records = saved === null ? [] : JSON.parse(saved);
    } catch (error) {
      throw new Error("Riwayat baca di perangkat tidak dapat dibaca.", { cause: error });
    }

    if (!Array.isArray(records)) {
      throw new Error("Riwayat baca di perangkat memiliki format yang tidak valid.");
    }

    return records.filter((record) => {
      if (!record || typeof record.id !== "string") {
        throw new Error("Riwayat baca di perangkat memiliki format yang tidak valid.");
      }
      if (!knownIds.has(record.id)) return false;
      if (
        typeof record.openedAt !== "string" ||
        !Number.isFinite(Date.parse(record.openedAt))
      ) {
        throw new Error("Riwayat baca di perangkat memiliki format yang tidak valid.");
      }
      return true;
    }).slice(0, MAX_RECORDS);
  }

  let records = readRecords();

  function writeRecords(nextRecords) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(nextRecords));
    } catch (error) {
      throw new Error("Riwayat baca tidak dapat disimpan di perangkat ini.", { cause: error });
    }
    records = nextRecords;
  }

  return Object.freeze({
    list() {
      return records.map((record) => ({ ...record }));
    },
    recordOpen(book) {
      if (!knownIds.has(book?.id)) {
        throw new Error("Kitab tidak terdaftar untuk penyimpanan riwayat baca.");
      }

      const record = { id: book.id, openedAt: new Date().toISOString() };
      writeRecords([
        record,
        ...records.filter(({ id }) => id !== book.id)
      ].slice(0, MAX_RECORDS));
      return { ...record };
    },
    remove(bookId) {
      if (!knownIds.has(bookId)) return;
      writeRecords(records.filter(({ id }) => id !== bookId));
    }
  });
}
