const STORAGE_KEY = "maktabah-saved-items-v1";
const ITEM_TYPES = new Set([
  "book",
  "quran-surah",
  "quran-juz",
  "dersler-item",
  "belajar-book"
]);

function assertIdentity(type, id) {
  if (!ITEM_TYPES.has(type) || typeof id !== "string" || !id.trim()) {
    throw new Error("Jenis atau ID item tersimpan tidak valid.");
  }
}

function validateSavedItem(item) {
  assertIdentity(item?.type, item?.id);
  if (!Number.isFinite(item.savedAt)) {
    throw new Error("Waktu penyimpanan item tidak valid.");
  }
  return { type: item.type, id: item.id, savedAt: item.savedAt };
}

function requireStorage(storage, write = false) {
  if (
    !storage ||
    typeof storage.getItem !== "function" ||
    (write && typeof storage.setItem !== "function")
  ) {
    throw new Error("Item tersimpan tidak tersedia di penyimpanan perangkat ini.");
  }
}

function readItems(storage) {
  requireStorage(storage);

  let saved;
  try {
    saved = storage.getItem(STORAGE_KEY);
  } catch (error) {
    throw new Error("Item tersimpan di perangkat tidak dapat dibaca.", { cause: error });
  }
  if (saved === null) return [];

  let state;
  try {
    state = JSON.parse(saved);
  } catch (error) {
    throw new Error("Item tersimpan di perangkat tidak dapat dibaca.", { cause: error });
  }
  if (state?.version !== 1 || !Array.isArray(state.items)) {
    throw new Error("Item tersimpan di perangkat memiliki format yang tidak valid.");
  }

  const keys = new Set();
  return state.items.map((item) => {
    let validItem;
    try {
      validItem = validateSavedItem(item);
    } catch (error) {
      throw new Error("Item tersimpan di perangkat memiliki format yang tidak valid.", { cause: error });
    }

    const key = `${validItem.type}\u0000${validItem.id}`;
    if (keys.has(key)) {
      throw new Error("Item tersimpan di perangkat memiliki format yang tidak valid.");
    }
    keys.add(key);
    return validItem;
  });
}

function writeItems(items, storage) {
  requireStorage(storage, true);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, items }));
  } catch (error) {
    throw new Error("Item tersimpan tidak dapat disimpan di perangkat ini.", { cause: error });
  }
}

function itemKey({ type, id }) {
  return `${type}\u0000${id}`;
}

export function listSavedItems(storage = globalThis.localStorage) {
  return readItems(storage);
}

export function isSavedItem(type, id, storage = globalThis.localStorage) {
  assertIdentity(type, id);
  return readItems(storage).some((item) => item.type === type && item.id === id);
}

export function setSavedItem(item, saved, storage = globalThis.localStorage) {
  const validItem = validateSavedItem(item);
  if (typeof saved !== "boolean") {
    throw new Error("Status simpan item tidak valid.");
  }

  const items = readItems(storage);
  const existing = items.find((entry) => itemKey(entry) === itemKey(validItem));
  if ((saved && existing) || (!saved && !existing)) return items;

  const nextItems = saved
    ? [...items, validItem]
    : items.filter((entry) => itemKey(entry) !== itemKey(validItem));
  writeItems(nextItems, storage);
  return nextItems.map((entry) => ({ ...entry }));
}

export function importLegacySavedItems(items, storage = globalThis.localStorage) {
  if (!Array.isArray(items)) {
    throw new Error("Daftar item lama tidak valid.");
  }
  const legacyItems = items.map(validateSavedItem);
  const currentItems = readItems(storage);
  const currentKeys = new Set(currentItems.map(itemKey));
  const nextItems = currentItems.slice();
  for (const item of legacyItems) {
    const key = itemKey(item);
    if (currentKeys.has(key)) continue;
    currentKeys.add(key);
    nextItems.push(item);
  }

  if (nextItems.length !== currentItems.length) writeItems(nextItems, storage);
  return nextItems.map((item) => ({ ...item }));
}
