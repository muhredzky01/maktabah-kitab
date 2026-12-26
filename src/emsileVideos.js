import { normalizeSearchText } from "./searchText.js";

export const EMESILE_TOTAL_BYTES = 250_986_628;
const mediaFileNumbers = [2, 1, 4, 3, 6, 5, 7, 8];

export const emsileVideos = Object.freeze(
  Array.from({ length: 8 }, (_, index) => {
    const number = index + 1;
    const mediaNumber = mediaFileNumbers[index];
    return Object.freeze({
      id: `emsile-${number}`,
      title: `Emsile — Pelajaran ${number}`,
      category: "Emsile",
      mediaKey: `videos/emsile-${String(mediaNumber).padStart(2, "0")}.mp4`,
      contentStatus: "unverified"
    });
  })
);

export function filterEmsileVideos(videos, { query = "", category = "" } = {}) {
  const normalizedQuery = normalizeSearchText(query);
  const normalizedCategory = normalizeSearchText(category);

  return videos.filter((video) => {
    const title = normalizeSearchText(video.title);
    const videoCategory = normalizeSearchText(video.category);
    const aliases = "amsilah amtsilah";
    return (
      (!normalizedQuery || `${title} ${videoCategory} ${aliases}`.includes(normalizedQuery)) &&
      (!normalizedCategory || videoCategory === normalizedCategory)
    );
  });
}

export function getEmsileVideoUrl(videoId, mediaBaseUrl) {
  const video = emsileVideos.find(({ id }) => id === videoId);
  if (!video || typeof mediaBaseUrl !== "string" || !mediaBaseUrl.trim()) return null;

  try {
    const base = new URL(mediaBaseUrl);
    const isLocalDevelopment =
      base.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(base.hostname);

    if (base.protocol !== "https:" && !isLocalDevelopment) return null;
    if (base.username || base.password) return null;

    return new URL(`/${video.mediaKey}`, base.origin).href;
  } catch {
    return null;
  }
}

export function isEmsileVideoAvailable(video, mediaUrl) {
  return Boolean(video && video.contentStatus === "available" && mediaUrl);
}
