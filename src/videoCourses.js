import courseData from "./videoCourses.json" with { type: "json" };
import { normalizeSearchText } from "./searchText.js";

const driveFileIdPattern = /^[a-zA-Z0-9_-]+$/;
const courseMediaKeyPattern = /^courses\/(?:kafiyah|awamil|maksud|bina)\/[1-9]\d*\.mp4$/;
const thirdAccountMediaKeyPattern = /^kitap-third\/kafiyah\/55\.mp4$/;
const kitapMediaKeyPattern =
  /^kitap(?:-primary)?\/(?:alaka|amali|isagoci|menar|metni-akaid|nurul-izah|izhar|kuduri-serif|talhis)\/[1-9]\d*\.mp4$/;
const lessonSearchIndex = new WeakMap();
const searchableTextPattern = /[^\p{L}\p{N}]+/gu;

function isPublicBlobUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export const videoCourses = Object.freeze(
  courseData.map((course) => {
    const lessonNumbers = course.lessonNumbers ??
      Array.from({ length: course.lessonCount }, (_, index) => index + 1);
    return Object.freeze({
      ...course,
      lessonNumbers,
      lessons: Object.freeze(
        lessonNumbers.map((number) => {
          const lesson = Object.freeze({
            id: `${course.id}-${number}`,
            title: `${course.title} — Pelajaran ${number}`,
            category: course.title,
            courseId: course.id,
            mediaSource: course.mediaSourceOverrides?.[String(number)] ?? course.mediaSource ?? "courses",
            number,
            fileName: `${number}.mp4`,
            fileId: course.fileIds[String(number)] ?? null,
            mediaKey: course.mediaKeys[String(number)] ?? null,
            blobUrl: course.blobUrls[String(number)] ?? null,
            blobDownloadUrl: course.blobDownloadUrls[String(number)] ?? null
          });
          lessonSearchIndex.set(lesson, {
            searchableText: normalizeSearchText(
              `${lesson.title} ${lesson.category} ${lesson.fileName}`
            ).replace(searchableTextPattern, " "),
            lessonCategory: normalizeSearchText(lesson.category)
          });
          return lesson;
        })
      )
    });
  })
);

export function filterVideoLessons(lessons, { query = "", category = "" } = {}) {
  const normalizedQuery = normalizeSearchText(query).replace(searchableTextPattern, " ").trim();
  const normalizedCategory = normalizeSearchText(category);

  return lessons.filter((lesson) => {
    let searchIndex = lessonSearchIndex.get(lesson);
    if (!searchIndex) {
      searchIndex = {
        searchableText: normalizeSearchText(
          `${lesson.title} ${lesson.category} ${lesson.fileName}`
        ).replace(searchableTextPattern, " "),
        lessonCategory: normalizeSearchText(lesson.category)
      };
      lessonSearchIndex.set(lesson, searchIndex);
    }
    return (
      (!normalizedQuery || searchIndex.searchableText.includes(normalizedQuery)) &&
      (!normalizedCategory || searchIndex.lessonCategory === normalizedCategory)
    );
  });
}

export function getVideoPreviewUrl(lesson) {
  if (!lesson || typeof lesson.fileId !== "string" || !driveFileIdPattern.test(lesson.fileId)) {
    return null;
  }

  return `https://drive.google.com/file/d/${lesson.fileId}/preview`;
}

export function getVideoMediaUrl(
  lesson,
  mediaBaseUrl,
  kitapMediaBaseUrl = "",
  kitapPrimaryMediaBaseUrl = "",
  kitapThirdMediaBaseUrl = ""
) {
  if (isPublicBlobUrl(lesson?.blobUrl)) return new URL(lesson.blobUrl).href;
  if (lesson?.blobUrl) return null;

  if (
    typeof lesson?.mediaKey !== "string" ||
    !(lesson.mediaSource === "kitap"
      ? kitapMediaKeyPattern.test(lesson.mediaKey)
      : lesson.mediaSource === "kitap-third"
        ? thirdAccountMediaKeyPattern.test(lesson.mediaKey)
        : courseMediaKeyPattern.test(lesson.mediaKey))
  ) {
    return null;
  }

  try {
    const isKitap = lesson.mediaSource === "kitap";
    const base = new URL(
      lesson.mediaSource === "kitap-third"
        ? kitapThirdMediaBaseUrl
        : isKitap
        ? lesson.mediaKey.startsWith("kitap-primary/")
          ? kitapPrimaryMediaBaseUrl
          : kitapMediaBaseUrl
        : mediaBaseUrl
    );
    const isLocalDevelopment =
      base.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(base.hostname);
    if ((base.protocol !== "https:" && !isLocalDevelopment) || base.username || base.password) {
      return null;
    }

    return new URL(lesson.mediaKey, `${base.origin}/`).href;
  } catch {
    return null;
  }
}

export function getVideoDownloadUrl(
  lesson,
  mediaBaseUrl,
  kitapMediaBaseUrl = "",
  kitapPrimaryMediaBaseUrl = "",
  kitapThirdMediaBaseUrl = ""
) {
  if (lesson?.blobUrl) {
    return isPublicBlobUrl(lesson.blobDownloadUrl) ? new URL(lesson.blobDownloadUrl).href : null;
  }

  const mediaUrl = getVideoMediaUrl(
    lesson,
    mediaBaseUrl,
    kitapMediaBaseUrl,
    kitapPrimaryMediaBaseUrl,
    kitapThirdMediaBaseUrl
  );
  if (!mediaUrl) return null;

  const downloadUrl = new URL(mediaUrl);
  downloadUrl.searchParams.set("download", "1");
  return downloadUrl.href;
}
