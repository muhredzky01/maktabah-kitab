const LAST_READ_KEY = "mk:quran:lastRead";
const MUSHAF_PAGE_KEY = "mk:quran:mushafPage";
const SETTINGS_KEY = "mk:quran:settings";
const BOOKMARKS_KEY = "mk:quran:bookmarks";
const NOTES_KEY = "mk:quran:notes";
const PINS_KEY = "mk:quran:pins";
const SEARCH_HISTORY_KEY = "mk:quran:searchHistory";
const TARGET_KEY = "mk:quran:target";
const PROGRESS_KEY = "mk:quran:progress";
const MAX_BOOKMARKS = 500;
const MAX_NOTES = 500;
const MAX_NOTE_LENGTH = 2_000;
const MAX_LABEL_LENGTH = 120;
const MAX_PINS = 50;
const MAX_SEARCH_HISTORY = 10;
const MAX_QUERY_LENGTH = 120;

export const QURAN_STORAGE_KEYS = Object.freeze({
  lastRead: LAST_READ_KEY,
  mushafPage: MUSHAF_PAGE_KEY,
  settings: SETTINGS_KEY,
  bookmarks: BOOKMARKS_KEY,
  notes: NOTES_KEY,
  pins: PINS_KEY,
  searchHistory: SEARCH_HISTORY_KEY,
  target: TARGET_KEY,
  progress: PROGRESS_KEY
});

const SETTING_VALIDATORS = {
  arabSize: (value) => ["S", "M", "L", "XL"].includes(value),
  transSize: (value) => ["S", "M", "L"].includes(value),
  showTranslation: (value) => typeof value === "boolean",
  mode: (value) => ["verse", "arabic", "translation"].includes(value)
};

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isReadingPosition(value) {
  return isRecord(value) &&
    Number.isInteger(value.surah) && value.surah >= 1 && value.surah <= 114 &&
    Number.isInteger(value.ayah) && value.ayah >= 1 && value.ayah <= 286;
}

function isValidVerseKey(key) {
  if (typeof key !== "string") return false;
  const match = key.match(/^([1-9]\d*):([1-9]\d*)$/u);
  if (!match) return false;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  return surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286;
}

function isValidNote(value) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= MAX_NOTE_LENGTH;
}

function isValidLabel(value) {
  return typeof value === "string" && value.length <= MAX_LABEL_LENGTH;
}

function report(onStorageError, message, cause) {
  const error = new Error(message, { cause });
  onStorageError(error);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function createQuranStore({
  getStorage = () => globalThis.localStorage,
  onStorageError = (error) => console.warn("Quran guest storage error:", error)
} = {}) {
  let storage = null;
  let lastRead = null;
  let mushafPage = 1;
  let settings = {};
  let bookmarks = [];
  let notes = {};
  let pinned = [];
  let searchHistory = [];
  let target = null;
  let progress = { date: today(), verses: 0 };

  try {
    storage = getStorage();
    if (!storage) throw new Error("localStorage is unavailable");
  } catch (error) {
    report(onStorageError, "Penyimpanan lokal Al-Qur’an tidak tersedia.", error);
  }

  function readStored(key) {
    if (!storage) return null;
    try {
      const value = storage.getItem(key);
      return value === null ? null : JSON.parse(value);
    } catch (error) {
      report(onStorageError, `Gagal membaca ${key}.`, error);
      return null;
    }
  }

  function persist(key, value) {
    if (!storage) return false;
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      report(onStorageError, `Gagal menyimpan ${key}.`, error);
      return false;
    }
  }

  const storedLastRead = readStored(LAST_READ_KEY);
  if (storedLastRead !== null) {
    if (isReadingPosition(storedLastRead) && typeof storedLastRead.ts === "string") {
      lastRead = { surah: storedLastRead.surah, ayah: storedLastRead.ayah, ts: storedLastRead.ts };
    } else {
      report(onStorageError, "Data bacaan Al-Qur’an tersimpan tidak valid.");
    }
  }

  const storedMushafPage = readStored(MUSHAF_PAGE_KEY);
  if (Number.isInteger(storedMushafPage) && storedMushafPage >= 1 && storedMushafPage <= 604) {
    mushafPage = storedMushafPage;
  }

  const storedSettings = readStored(SETTINGS_KEY);
  if (storedSettings !== null) {
    if (!isRecord(storedSettings)) {
      report(onStorageError, "Preferensi Al-Qur’an tersimpan tidak valid.");
    } else {
      settings = Object.fromEntries(
        Object.entries(storedSettings).filter(([key, value]) =>
          SETTING_VALIDATORS[key]?.(value)
        )
      );
    }
  }

  const storedBookmarks = readStored(BOOKMARKS_KEY);
  if (storedBookmarks !== null) {
    if (!Array.isArray(storedBookmarks)) {
      report(onStorageError, "Data bookmark Al-Qur’an tersimpan tidak valid.");
    } else {
      bookmarks = storedBookmarks
        .filter((item) =>
          isRecord(item) &&
          isValidVerseKey(item.key) &&
          typeof item.ts === "string" &&
          (item.label === undefined || isValidLabel(item.label))
        )
        .map((item) => ({
          key: item.key,
          ts: item.ts,
          ...(typeof item.label === "string" && item.label ? { label: item.label } : {})
        }));
    }
  }

  const storedNotes = readStored(NOTES_KEY);
  if (storedNotes !== null) {
    if (!isRecord(storedNotes)) {
      report(onStorageError, "Data catatan Al-Qur’an tersimpan tidak valid.");
    } else {
      notes = Object.fromEntries(
        Object.entries(storedNotes).filter(([key, value]) =>
          isValidVerseKey(key) && isValidNote(value)
        )
      );
    }
  }

  const storedPins = readStored(PINS_KEY);
  if (storedPins !== null) {
    if (!Array.isArray(storedPins)) {
      report(onStorageError, "Data pin Al-Qur’an tersimpan tidak valid.");
    } else {
      pinned = [...new Set(storedPins.filter(isValidVerseKey))].slice(0, MAX_PINS);
    }
  }

  const storedHistory = readStored(SEARCH_HISTORY_KEY);
  if (storedHistory !== null) {
    if (!Array.isArray(storedHistory)) {
      report(onStorageError, "Riwayat pencarian Al-Qur’an tersimpan tidak valid.");
    } else {
      searchHistory = storedHistory.filter((entry) =>
        isRecord(entry) &&
        typeof entry.q === "string" &&
        entry.q.length > 0 &&
        entry.q.length <= MAX_QUERY_LENGTH &&
        typeof entry.ts === "string"
      ).slice(0, MAX_SEARCH_HISTORY);
    }
  }

  const storedTarget = readStored(TARGET_KEY);
  if (storedTarget !== null) {
    if (isRecord(storedTarget) &&
        Number.isInteger(storedTarget.dailyVerses) &&
        storedTarget.dailyVerses >= 1 &&
        storedTarget.dailyVerses <= 1_000) {
      target = { dailyVerses: storedTarget.dailyVerses };
    } else {
      report(onStorageError, "Target bacaan Al-Qur’an tersimpan tidak valid.");
    }
  }

  const storedProgress = readStored(PROGRESS_KEY);
  if (storedProgress !== null) {
    if (isRecord(storedProgress) &&
        typeof storedProgress.date === "string" &&
        Number.isInteger(storedProgress.verses) &&
        storedProgress.verses >= 0) {
      progress = { date: storedProgress.date, verses: storedProgress.verses };
      if (progress.date !== today()) {
        progress = { date: today(), verses: 0 };
      }
    } else {
      report(onStorageError, "Progres bacaan Al-Qur’an tersimpan tidak valid.");
    }
  }

  return {
    readLastRead() {
      return lastRead ? { ...lastRead } : null;
    },
    writeLastRead(position) {
      if (!isReadingPosition(position)) {
        throw new TypeError("Posisi bacaan Al-Qur’an tidak valid.");
      }
      lastRead = { surah: position.surah, ayah: position.ayah, ts: new Date().toISOString() };
      return persist(LAST_READ_KEY, lastRead);
    },
    readMushafPage() {
      return mushafPage;
    },
    writeMushafPage(page) {
      if (!Number.isInteger(page) || page < 1 || page > 604) return false;
      mushafPage = page;
      return persist(MUSHAF_PAGE_KEY, mushafPage);
    },
    clearReadingHistory() {
      lastRead = null;
      mushafPage = 1;
      let cleared = true;
      if (storage?.removeItem) {
        try {
          storage.removeItem(LAST_READ_KEY);
          storage.removeItem(MUSHAF_PAGE_KEY);
        } catch (error) {
          report(onStorageError, "Gagal menghapus riwayat bacaan Al-Qur’an.", error);
          cleared = false;
        }
      } else {
        try {
          storage?.setItem?.(LAST_READ_KEY, "null");
          storage?.setItem?.(MUSHAF_PAGE_KEY, "1");
        } catch (error) {
          report(onStorageError, "Gagal menghapus riwayat bacaan Al-Qur’an.", error);
          cleared = false;
        }
      }
      return cleared;
    },
    readSettings() {
      return { ...settings };
    },
    writeSettings(nextSettings) {
      if (!isRecord(nextSettings)) {
        throw new TypeError("Preferensi Al-Qur’an harus berupa objek.");
      }
      for (const [key, value] of Object.entries(nextSettings)) {
        if (SETTING_VALIDATORS[key] && !SETTING_VALIDATORS[key](value)) {
          throw new TypeError(`Preferensi Al-Qur’an tidak valid: ${key}.`);
        }
      }
      settings = {
        ...settings,
        ...Object.fromEntries(
          Object.entries(nextSettings).filter(([key]) => Object.hasOwn(SETTING_VALIDATORS, key))
        )
      };
      return persist(SETTINGS_KEY, settings);
    },
    readBookmarks() {
      return bookmarks.map((bookmark) => ({ ...bookmark }));
    },
    isBookmarked(key) {
      if (!isValidVerseKey(key)) return false;
      return bookmarks.some((bookmark) => bookmark.key === key);
    },
    addBookmark(key, options = {}) {
      if (!isValidVerseKey(key)) {
        throw new TypeError("Kunci ayat tidak valid.");
      }
      if (bookmarks.some((bookmark) => bookmark.key === key)) {
        return true;
      }
      const label = typeof options?.label === "string" && options.label.trim()
        ? options.label.trim().slice(0, MAX_LABEL_LENGTH)
        : null;
      bookmarks = [
        { key, ts: new Date().toISOString(), ...(label ? { label } : {}) },
        ...bookmarks
      ].slice(0, MAX_BOOKMARKS);
      return persist(BOOKMARKS_KEY, bookmarks);
    },
    renameBookmark(key, label) {
      if (!isValidVerseKey(key)) return false;
      if (!isValidLabel(label)) {
        throw new TypeError("Label bookmark tidak valid.");
      }
      const trimmed = label.trim().slice(0, MAX_LABEL_LENGTH);
      bookmarks = bookmarks.map((bookmark) =>
        bookmark.key === key
          ? {
            ...bookmark,
            ...(trimmed ? { label: trimmed } : { label: undefined })
          }
          : bookmark
      );
      return persist(BOOKMARKS_KEY, bookmarks);
    },
    removeBookmark(key) {
      if (!isValidVerseKey(key)) return false;
      bookmarks = bookmarks.filter((bookmark) => bookmark.key !== key);
      return persist(BOOKMARKS_KEY, bookmarks);
    },
    readNotes() {
      return { ...notes };
    },
    getNote(key) {
      return isValidVerseKey(key) ? (notes[key] ?? "") : "";
    },
    saveNote(key, body) {
      if (!isValidVerseKey(key)) {
        throw new TypeError("Kunci ayat tidak valid.");
      }
      if (typeof body !== "string") {
        throw new TypeError("Catatan harus berupa teks.");
      }
      if (!body.trim()) {
        delete notes[key];
      } else {
        if (body.length > MAX_NOTE_LENGTH) {
          throw new TypeError("Catatan terlalu panjang.");
        }
        if (!notes[key] && Object.keys(notes).length >= MAX_NOTES) {
          throw new TypeError("Jumlah catatan sudah mencapai batas.");
        }
        notes[key] = body.trim();
      }
      return persist(NOTES_KEY, notes);
    },
    readPinned() {
      return [...pinned];
    },
    isPinned(key) {
      return isValidVerseKey(key) && pinned.includes(key);
    },
    togglePin(key) {
      if (!isValidVerseKey(key)) {
        throw new TypeError("Kunci ayat tidak valid.");
      }
      if (pinned.includes(key)) {
        pinned = pinned.filter((item) => item !== key);
      } else {
        if (pinned.length >= MAX_PINS) {
          throw new TypeError("Jumlah pin sudah mencapai batas.");
        }
        pinned = [...pinned, key];
      }
      persist(PINS_KEY, pinned);
      return pinned.includes(key);
    },
    readSearchHistory() {
      return searchHistory.map((entry) => ({ ...entry }));
    },
    addSearchHistory(query) {
      if (typeof query !== "string") return false;
      const trimmed = query.trim().slice(0, MAX_QUERY_LENGTH);
      if (!trimmed) return false;
      searchHistory = [
        { q: trimmed, ts: new Date().toISOString() },
        ...searchHistory.filter((entry) => entry.q !== trimmed)
      ].slice(0, MAX_SEARCH_HISTORY);
      return persist(SEARCH_HISTORY_KEY, searchHistory);
    },
    clearSearchHistory() {
      searchHistory = [];
      return persist(SEARCH_HISTORY_KEY, searchHistory);
    },
    readTarget() {
      return target ? { ...target } : null;
    },
    writeTarget(dailyVerses) {
      if (!Number.isInteger(dailyVerses) || dailyVerses < 1 || dailyVerses > 1_000) {
        throw new TypeError("Target bacaan tidak valid.");
      }
      target = { dailyVerses };
      return persist(TARGET_KEY, target);
    },
    readProgress() {
      if (progress.date !== today()) {
        progress = { date: today(), verses: 0 };
      }
      return { ...progress };
    },
    addProgress(count) {
      if (!Number.isInteger(count) || count < 0) {
        throw new TypeError("Progres bacaan tidak valid.");
      }
      const current = progress.date === today()
        ? progress.verses
        : 0;
      progress = { date: today(), verses: current + count };
      persist(PROGRESS_KEY, progress);
      return { ...progress };
    }
  };
}
