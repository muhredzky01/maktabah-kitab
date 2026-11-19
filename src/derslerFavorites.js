const STORAGE_KEY = "maktabah-dersler-favorites-v1";

export function createDerslerFavoritesStore({
  itemIds,
  storage = globalThis.localStorage
} = {}) {
  if (!Array.isArray(itemIds)) {
    throw new Error("Daftar materi Dersler untuk favorit tidak valid.");
  }
  if (
    !storage ||
    typeof storage.getItem !== "function" ||
    typeof storage.setItem !== "function"
  ) {
    throw new Error("Favorit Dersler tidak tersedia di penyimpanan perangkat ini.");
  }

  const knownIds = new Set(itemIds.filter((id) => typeof id === "string"));
  let favorites;
  try {
    const saved = storage.getItem(STORAGE_KEY);
    const records = saved === null ? [] : JSON.parse(saved);
    if (!Array.isArray(records) || records.some((id) => typeof id !== "string")) {
      throw new Error("format favorit tidak valid");
    }
    favorites = [...new Set(records.filter((id) => knownIds.has(id)))];
  } catch (error) {
    throw new Error("Favorit Dersler di perangkat tidak dapat dibaca.", { cause: error });
  }

  function writeFavorites(nextFavorites) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(nextFavorites));
    } catch (error) {
      throw new Error("Favorit Dersler tidak dapat disimpan di perangkat ini.", { cause: error });
    }
    favorites = nextFavorites;
  }

  return Object.freeze({
    list() {
      return [...favorites];
    },
    has(id) {
      return knownIds.has(id) && favorites.includes(id);
    },
    toggle(id) {
      if (!knownIds.has(id)) {
        throw new Error("Materi tidak terdaftar untuk favorit Dersler.");
      }

      const isFavorite = favorites.includes(id);
      writeFavorites(
        isFavorite
          ? favorites.filter((favoriteId) => favoriteId !== id)
          : [id, ...favorites]
      );
      return !isFavorite;
    }
  });
}
