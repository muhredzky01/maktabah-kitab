import { importLegacySavedItems } from "./savedItems.js";

const prefixes = Object.freeze({
  video: "video",
  pdf: "pdf",
  collection: "collection"
});

export function getDerslerSavedItemId(kind, id) {
  const prefix = prefixes[kind];
  if (!prefix || typeof id !== "string" || !id.trim()) {
    throw new Error("Jenis materi Dersler atau ID tidak valid.");
  }
  return `${prefix}:${id}`;
}

export function getLegacyDerslerFavoriteId(item) {
  if (item?.type !== "dersler-item" || typeof item.id !== "string") return null;
  const separator = item.id.indexOf(":");
  if (separator < 1) return null;

  const kind = item.id.slice(0, separator);
  const id = item.id.slice(separator + 1);
  if (!Object.values(prefixes).includes(kind) || !id) return null;
  return kind === "pdf" ? `mektubat:${id}` : id;
}

export function importLegacyDerslerFavorites(
  favoriteIds,
  { videoIds, pdfKeys, collectionIds, savedAt = Date.now() },
  storage = globalThis.localStorage
) {
  if (
    !Array.isArray(favoriteIds) ||
    !Array.isArray(videoIds) ||
    !Array.isArray(pdfKeys) ||
    !Array.isArray(collectionIds) ||
    !Number.isFinite(savedAt) ||
    [...favoriteIds, ...videoIds, ...pdfKeys, ...collectionIds].some(
      (id) => typeof id !== "string"
    )
  ) {
    throw new Error("Daftar favorit Dersler lama tidak valid.");
  }

  const videoIdSet = new Set(videoIds);
  const pdfKeySet = new Set(pdfKeys);
  const collectionIdSet = new Set(collectionIds);
  const items = favoriteIds.map((legacyId) => {
    const candidates = [];
    if (videoIdSet.has(legacyId)) {
      candidates.push({ kind: "video", id: legacyId });
    }
    if (collectionIdSet.has(legacyId)) {
      candidates.push({ kind: "collection", id: legacyId });
    }
    if (legacyId.startsWith("mektubat:")) {
      const key = legacyId.slice("mektubat:".length);
      if (pdfKeySet.has(key)) candidates.push({ kind: "pdf", id: key });
    }
    if (candidates.length > 1) {
      throw new Error(`Favorit Dersler lama ambigu: ${legacyId}`);
    }
    const candidate = candidates[0];
    return candidate
      ? {
          type: "dersler-item",
          id: getDerslerSavedItemId(candidate.kind, candidate.id),
          savedAt
        }
      : null;
  }).filter(Boolean);

  return importLegacySavedItems(items, storage);
}
