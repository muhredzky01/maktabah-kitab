import { mektubatKirkManaVolumes } from "./mektubatKirkManaData.js";
import { normalizeSearchText } from "./searchText.js";

export { mektubatKirkManaVolumes };

const allowedPdfKeys = new Set(
  mektubatKirkManaVolumes.flatMap(({ files }) => files.map(({ key }) => key))
);

export function getMektubatPdfUrl(key, mediaBaseUrl, download = false) {
  if (!allowedPdfKeys.has(key) || typeof mediaBaseUrl !== "string") return null;

  try {
    const base = new URL(mediaBaseUrl);
    if (base.protocol !== "https:" || base.username || base.password) return null;

    const url = new URL(key, `${base.origin}/`);
    if (download) url.searchParams.set("download", "1");
    return url.href;
  } catch {
    return null;
  }
}

const mektubatPdfFiles = mektubatKirkManaVolumes.flatMap((volume) =>
  volume.files.map((file) => ({
    ...file,
    sourceVolumeId: volume.id,
    sourceVolumeTitle: volume.title
  }))
);

function getMektubatPdfDisplayTitle(file) {
  const numberedFile = /^(\d+)\.pdf$/i.exec(file.name);
  return numberedFile ? `Mektub ${Number(numberedFile[1])}` : file.name;
}

const mektubatPdfSearchIndex = new WeakMap(
  mektubatPdfFiles.map((file) => {
    const displayTitle = getMektubatPdfDisplayTitle(file);
    return [
      file,
      {
        displayTitle,
        searchableText: normalizeSearchText(
          `Mektubat KIRK MANA ${file.sourceVolumeTitle} ${file.name} ${displayTitle}`
        ),
        mektubSearchText: normalizeSearchText(`${file.name} ${displayTitle}`)
      }
    ];
  })
);

export function filterMektubatPdfCollections({
  query = "",
  category = "",
  volume = "",
  mektubQuery = ""
} = {}) {
  if (category && category !== "Mektubat KIRK MANA") return [];
  if (volume && !mektubatKirkManaVolumes.some(({ id }) => id === volume)) return [];

  const normalizedQuery = normalizeSearchText(query);
  const normalizedMektubQuery = normalizeSearchText(mektubQuery);
  const exactMektubNumber = /^(?:mektub\s*)?(\d+)$/i.exec(normalizedMektubQuery);
  const files = mektubatPdfFiles
    .filter((file) => {
      if (volume && file.sourceVolumeId !== volume) return false;

      const searchIndex = mektubatPdfSearchIndex.get(file);
      const { displayTitle } = searchIndex;
      const matchesQuery =
        !normalizedQuery ||
        searchIndex.searchableText.includes(normalizedQuery);
      const matchesMektub = !normalizedMektubQuery ||
        (exactMektubNumber
          ? displayTitle === `Mektub ${Number(exactMektubNumber[1])}`
          : searchIndex.mektubSearchText.includes(normalizedMektubQuery));

      return matchesQuery && matchesMektub;
    })
    .map((file) => ({
      ...file,
      displayTitle: mektubatPdfSearchIndex.get(file).displayTitle
    }));

  return files.length
    ? [{ id: "mektubat-kirk-mana", title: "Mektubat Kırk Mana", files }]
    : [];
}
