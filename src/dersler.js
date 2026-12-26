import {
  emsileVideos,
  filterEmsileVideos,
  getEmsileVideoUrl,
  isEmsileVideoAvailable
} from "./emsileVideos.js";
import {
  filterVideoLessons,
  getVideoDownloadUrl,
  getVideoMediaUrl,
  videoCourses
} from "./videoCourses.js";
import { createOfflineVideoStore } from "./offlineVideoStore.js";
import { createOfflinePdfStore } from "./offlinePdfStore.js";
import { createOfflinePdfSources } from "./offlinePdfSources.js";
import { loadCatalogBooks } from "./dataLoader.js";
import { createVideoProgressStore } from "./videoProgress.js";
import { createDerslerFavoritesStore } from "./derslerFavorites.js";
import {
  getDerslerSavedItemId,
  getLegacyDerslerFavoriteId,
  importLegacyDerslerFavorites
} from "./derslerSavedItems.js";
import { listSavedItems, setSavedItem } from "./savedItems.js";
import { bindThemeToggle } from "./themeToggle.js";
import { createDersCover, createCatalogHeroArt } from "./catalogArtwork.js";
import {
  buildCatalogRouteUrl,
  readCatalogRouteState
} from "./catalogRouteState.js";
import {
  COURSE_MEDIA_BASE_URL,
  KITAP_MEDIA_BASE_URL,
  KITAP_PRIMARY_MEDIA_BASE_URL,
  KITAP_THIRD_MEDIA_BASE_URL,
  MEDIA_BASE_URL
} from "./mediaConfig.js";
import {
  filterTelegramResources,
  groupTelegramResources,
  isSafeTelegramLink,
  telegramResources
} from "./telegramResources.js";
import {
  filterMektubatPdfCollections,
  getMektubatPdfUrl,
  mektubatKirkManaVolumes
} from "./mektubatKirkMana.js";
import {
  applyLocale,
  applyTranslations,
  getLocale,
  setLocale,
  setTranslatedAttribute,
  setTranslatedText,
  translate
} from "./i18n.js";
import { registerOfflineShell } from "./pwa.js";
import "./style.css";
import "./redesign.css";

const initialLocale = getLocale();
document.documentElement.classList.add("dersler-route");
applyLocale(initialLocale);
applyTranslations(document);
document.title = translate("dersler.page.title");
document.querySelector('meta[name="description"]').content = translate("dersler.page.description");
const localeSelect = document.querySelector("#locale-select");
if (!localeSelect) throw new Error("Elemen wajib tidak ditemukan: #locale-select");
localeSelect.value = initialLocale;
const compactLocaleQuery = window.matchMedia("(max-width: 1023px)");
function syncLocaleOptionLabels() {
  const compact = compactLocaleQuery.matches;
  for (const option of localeSelect.options) {
    const fullName = translate(`language.name.${option.value}`);
    option.textContent = compact ? option.value.toUpperCase() : fullName;
  }
}
syncLocaleOptionLabels();
compactLocaleQuery.addEventListener?.("change", syncLocaleOptionLabels);
const themeToggle = document.querySelector("#theme-toggle");
const themeToast = document.querySelector("#theme-toast");
const derslerToast = document.querySelector("#dersler-toast");
if (!themeToggle || !themeToast) throw new Error("Elemen kontrol tema tidak tersedia.");
let themeToastTimer;
let derslerToastTimer;
function announceDersler(messageKey, values = {}) {
  derslerToast.textContent = translate(messageKey, values);
  derslerToast.classList.add("is-visible");
  window.clearTimeout(derslerToastTimer);
  derslerToastTimer = window.setTimeout(
    () => derslerToast.classList.remove("is-visible"),
    3000
  );
}
function notifyThemeStorageWarning() {
  themeToast.textContent = translate("theme.storageWarning");
  themeToast.classList.add("is-visible");
  window.clearTimeout(themeToastTimer);
  themeToastTimer = window.setTimeout(() => themeToast.classList.remove("is-visible"), 3000);
}
const themeController = bindThemeToggle({
  button: themeToggle,
  translate,
  notify: notifyThemeStorageWarning
});
const derslerSummary = document.querySelector(".dersler-description");
const derslerHero = document.querySelector(".dersler-hero");
derslerHero?.append(createCatalogHeroArt(document, "dersler"));
const emsileCount = document.querySelector("#emsile-collection .drive-video-course-count");
const emsileSummary = document.querySelector("#emsile-collection .drive-video-course-summary");
const emsileDescription = document.createElement("span");
emsileDescription.className = "drive-video-course-description";
const emsileTitle = emsileSummary?.querySelector(".drive-video-course-title");
if (emsileSummary && emsileCount && emsileTitle) {
  const cover = createDersCover(document, {
    title: "Kitap Amsilah",
    arabicTitle: "الأمثلة",
    subjectId: "emsile-collection"
  });
  cover.className += " drive-video-course-cover";
  const copy = document.createElement("span");
  copy.className = "drive-video-course-copy";
  copy.append(emsileTitle, emsileDescription);
  emsileSummary.prepend(cover);
  emsileSummary.insertBefore(copy, emsileCount);
}
function refreshPageTranslations() {
  setTranslatedText(derslerSummary, "dersler.hero.summary", {
    videos: emsileVideos.length +
      videoCourses.reduce((total, course) => total + course.lessons.length, 0),
    files: 479,
    collections: 5
  });
  setTranslatedText(emsileCount, "dersler.label.lessonCount", { count: 8 });
  setTranslatedText(emsileDescription, "dersler.emsile.intro");
}
refreshPageTranslations();
localeSelect.addEventListener("change", () => {
  setLocale(localeSelect.value);
  applyTranslations(document);
  syncLocaleOptionLabels();
  themeController.refreshLabel();
  document.title = translate("dersler.page.title");
  document.querySelector('meta[name="description"]').content = translate("dersler.page.description");
  refreshPageTranslations();
});

const searchInput = document.querySelector("#resource-search");
const initialRouteState = readCatalogRouteState(window.location.search);
searchInput.value = initialRouteState.query;
let savedOnly = initialRouteState.savedOnly;
const savedToggle = document.querySelector("#dersler-saved-toggle");
const savedCount = document.querySelector("#dersler-saved-count");
if (!savedToggle || !savedCount || !derslerToast) {
  throw new Error("Kontrol favorit Dersler tidak tersedia.");
}
savedToggle.setAttribute("aria-pressed", String(savedOnly));
function syncCatalogRoute() {
  const url = buildCatalogRouteUrl(window.location, {
    query: searchInput.value,
    savedOnly
  });
  window.history.replaceState(null, "", url);
}
const categorySelect = document.querySelector("#resource-category");
const groupsContainer = document.querySelector("#resource-groups");
const resultCount = document.querySelector("#resource-count");
const emptyState = document.querySelector("#resource-empty");
const emptyTitle = emptyState.querySelector("h2");
const emptyBody = emptyState.querySelector("p");
const resetButton = document.querySelector("#reset-resource-filters");
const emsileCollection = document.querySelector("#emsile-collection");
const videoList = document.querySelector("#emsile-video-list");
const offlineStatus = document.querySelector("#offline-status");
const driveVideoCourses = document.querySelector("#drive-video-courses");
const mektubatKirkManaCourses = document.querySelector("#mektubat-kirk-mana-courses");
const driveVideoDialog = document.querySelector("#drive-video-dialog");
const drivePlayerTitle = document.querySelector("#drive-player-title");
const drivePlayerClose = document.querySelector("#drive-player-close");
const driveVideoDialogContent = document.querySelector("#drive-video-dialog-content");
const mektubatPdfDialog = document.querySelector("#mektubat-pdf-dialog");
const mektubatPdfDialogTitle = document.querySelector("#mektubat-pdf-dialog-title");
const mektubatPdfDialogClose = document.querySelector("#mektubat-pdf-dialog-close");
const mektubatPdfFrame = document.querySelector("#mektubat-pdf-frame");
const mektubatPdfDialogStatus = document.querySelector("#mektubat-pdf-dialog-status");
const toggleAllCoursesButton = document.querySelector("#toggle-all-courses");
const filterPillsContainer = document.querySelector("#quick-filter-pills");
const continueWatching = document.querySelector("#continue-watching");
const continueWatchingList = document.querySelector("#continue-watching-list");
const progressStatus = document.querySelector("#progress-status");
const offlineDownloadSummary = document.querySelector("#offline-download-summary");
const offlineDownloadList = document.querySelector("#offline-download-list");
const mektubatSearchTools = document.querySelector("#mektubat-search-tools");
const mektubatVolumeFilter = document.querySelector("#mektubat-volume-filter");
const mektubatNumberSearch = document.querySelector("#mektubat-number-search");

const courseLessons = videoCourses.flatMap((course) => course.lessons);
let emsileVideosForView = emsileVideos;
const progressVideos = [
  ...emsileVideos.map((video) => ({
    ...video,
    courseId: "emsile",
    number: Number(video.id.slice("emsile-".length))
  })),
  ...courseLessons
];
const videosById = new Map(progressVideos.map((video) => [video.id, video]));
const totalMektubatFiles = mektubatKirkManaVolumes.reduce(
  (total, volume) => total + volume.files.length,
  0
);
const totalItems =
  telegramResources.length + emsileVideos.length + courseLessons.length + totalMektubatFiles;
const derslerFavoriteItemIds = [
  ...progressVideos.map(({ id }) => id),
  ...mektubatKirkManaVolumes.flatMap(({ files }) =>
    files.map(({ key }) => `mektubat:${key}`)
  ),
  ...telegramResources.map(({ id }) => id)
];
let derslerFavoritesStore = null;
let derslerFavoriteIds = new Set();
try {
  derslerFavoritesStore = createDerslerFavoritesStore({
    itemIds: derslerFavoriteItemIds
  });
  const migrationKey = "maktabah-saved-items-v1-dersler-imported";
  if (localStorage.getItem(migrationKey) !== "1") {
    importLegacyDerslerFavorites(derslerFavoritesStore.list(), {
      videoIds: progressVideos.map(({ id }) => id),
      pdfKeys: mektubatKirkManaVolumes.flatMap(({ files }) =>
        files.map(({ key }) => key)
      ),
      collectionIds: telegramResources.map(({ id }) => id)
    });
    localStorage.setItem(migrationKey, "1");
  }
  derslerFavoriteIds = new Set(
    listSavedItems()
      .filter(({ type }) => type === "dersler-item")
      .map(getLegacyDerslerFavoriteId)
      .filter(Boolean)
  );
} catch (error) {
  console.error("Favorit Dersler tidak tersedia.", error);
  derslerFavoriteIds = new Set(derslerFavoritesStore?.list() ?? []);
  announceDersler("dersler.favorite.storageWarning");
}
updateDerslerFavoriteCount();
const mektubatPageByCollection = new Map();
const mektubatPageSize = 20;
const coursePageById = new Map();
const coursePageSize = 12;
const courseRenderTargets = new WeakMap();
let resourceSearchTimer;
const courseRenderObserver = typeof IntersectionObserver === "undefined"
  ? null
  : new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !entry.target.open) continue;
      const target = courseRenderTargets.get(entry.target);
      if (!target) continue;
      renderCourseLessonPage(
        target.lessons,
        target.course,
        coursePageById.get(target.course.id) ?? 0,
        target.grid,
        target.navigation
      );
      courseRenderObserver.unobserve(entry.target);
    }
  }, { rootMargin: "600px 0px" });

for (const [selector, node] of [
  ["#resource-search", searchInput],
  ["#resource-category", categorySelect],
  ["#resource-groups", groupsContainer],
  ["#resource-count", resultCount],
  ["#dersler-saved-toggle", savedToggle],
  ["#dersler-saved-count", savedCount],
  ["#dersler-toast", derslerToast],
  ["#resource-empty", emptyState],
  ["#reset-resource-filters", resetButton],
  ["#emsile-collection", emsileCollection],
  ["#emsile-video-list", videoList],
  ["#offline-status", offlineStatus],
  ["#drive-video-courses", driveVideoCourses],
  ["#mektubat-kirk-mana-courses", mektubatKirkManaCourses],
  ["#drive-video-dialog", driveVideoDialog],
  ["#drive-player-title", drivePlayerTitle],
  ["#drive-player-close", drivePlayerClose],
  ["#drive-video-dialog-content", driveVideoDialogContent],
  ["#mektubat-pdf-dialog", mektubatPdfDialog],
  ["#mektubat-pdf-dialog-title", mektubatPdfDialogTitle],
  ["#mektubat-pdf-dialog-close", mektubatPdfDialogClose],
  ["#mektubat-pdf-frame", mektubatPdfFrame],
  ["#mektubat-pdf-dialog-status", mektubatPdfDialogStatus],
  ["#continue-watching", continueWatching],
  ["#continue-watching-list", continueWatchingList],
  ["#progress-status", progressStatus],
  ["#offline-download-summary", offlineDownloadSummary],
  ["#offline-download-list", offlineDownloadList],
  ["#mektubat-search-tools", mektubatSearchTools],
  ["#mektubat-volume-filter", mektubatVolumeFilter],
  ["#mektubat-number-search", mektubatNumberSearch]
]) {
  if (!node) throw new Error(`Elemen wajib tidak ditemukan: ${selector}`);
}

let offlineStore;
let offlinePdfStore = createOfflinePdfStore({
  sources: createOfflinePdfSources({
    books: [],
    catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
    mektubatMediaBaseUrl: KITAP_MEDIA_BASE_URL
  })
});

async function loadOfflinePdfCatalog() {
  try {
    const books = await loadCatalogBooks();
    offlinePdfStore = createOfflinePdfStore({
      sources: createOfflinePdfSources({
        books,
        catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
        mektubatMediaBaseUrl: KITAP_MEDIA_BASE_URL
      })
    });
    await renderOfflineDownloads();
  } catch (error) {
    console.error("Katalog sumber PDF offline gagal dimuat.", error);
  }
}
let savedVideoIds = new Set();
let savedPdfIds = new Set();
let offlinePdfListReady = false;
let offlineReady = false;
let progressStore;
let progressById = new Map();

try {
  offlineStore = createOfflineVideoStore({
    videos: progressVideos,
    getVideoUrl(video) {
      return video.id.startsWith("emsile-")
        ? getEmsileVideoUrl(video.id, MEDIA_BASE_URL)
        : getVideoMediaUrl(
            video,
            COURSE_MEDIA_BASE_URL,
            KITAP_MEDIA_BASE_URL,
            KITAP_PRIMARY_MEDIA_BASE_URL,
            KITAP_THIRD_MEDIA_BASE_URL
          );
    }
  });
} catch (error) {
  console.error("Penyimpanan video offline tidak tersedia.", error);
}
try {
  progressStore = createVideoProgressStore({ videos: progressVideos });
  progressById = new Map(progressStore.list().map((record) => [record.id, record]));
} catch (error) {
  console.error("Riwayat video di perangkat tidak tersedia.", error);
  progressStore = null;
  setTranslatedText(progressStatus, "dersler.status.historyUnavailable");
}

const categories = new Set([
  "Emsile",
  ...videoCourses.map(({ title }) => title),
  "Mektubat KIRK MANA",
  "telegram",
  ...telegramResources.map(({ category }) => category)
]);
for (const category of categories) {
  const option = document.createElement("option");
  option.value = category;
  if (category === "telegram") {
    setTranslatedText(option, "dersler.quickFilters.collections");
  } else {
    option.textContent = category === "Mektubat KIRK MANA"
      ? "Mektubat Kırk Mana"
      : category;
  }
  categorySelect.append(option);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KiB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MiB`;
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainder = safeSeconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function setVideoStatus(node, key, values = {}) {
  if (!key) {
    delete node.dataset.i18n;
    node.textContent = "";
    return;
  }
  setTranslatedText(node, key, values);
}

const derslerFavoriteIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"></path></svg>';

function isDerslerFavoriteVisible(id) {
  return !savedOnly || derslerFavoriteIds.has(id);
}

function updateDerslerFavoriteCount() {
  savedCount.textContent = new Intl.NumberFormat(getLocale()).format(derslerFavoriteIds.size);
}

function syncDerslerFavoriteButton(button, id, title) {
  const isFavorite = derslerFavoriteIds.has(id);
  button.classList.toggle("is-favorite", isFavorite);
  button.setAttribute("aria-pressed", String(isFavorite));
  setTranslatedAttribute(
    button,
    "aria-label",
    isFavorite ? "dersler.favorite.remove" : "dersler.favorite.save",
    { title }
  );
}

function createDerslerFavoriteButton(id, title, kind, legacyId = id) {
  const button = document.createElement("button");
  button.className = "dersler-favorite-toggle";
  button.type = "button";
  button.innerHTML = derslerFavoriteIcon;
  syncDerslerFavoriteButton(button, legacyId, title);
  button.addEventListener("click", () => {
    let isFavorite;
    try {
      isFavorite = !derslerFavoriteIds.has(legacyId);
      setSavedItem({
        type: "dersler-item",
        id: getDerslerSavedItemId(kind, id),
        savedAt: Date.now()
      }, isFavorite);
      if (derslerFavoritesStore?.has(legacyId) !== isFavorite) {
        derslerFavoritesStore?.toggle(legacyId);
      }
      derslerFavoriteIds = new Set(
        listSavedItems()
          .filter(({ type }) => type === "dersler-item")
          .map(getLegacyDerslerFavoriteId)
          .filter(Boolean)
      );
      announceDersler(
        isFavorite ? "dersler.favorite.saved" : "dersler.favorite.removed",
        { title }
      );
    } catch (error) {
      console.error(`Favorit Dersler ${legacyId} tidak dapat disimpan.`, error);
      isFavorite = !derslerFavoriteIds.has(legacyId);
      if (isFavorite) derslerFavoriteIds.add(legacyId);
      else derslerFavoriteIds.delete(legacyId);
      announceDersler("dersler.favorite.storageWarning");
    }

    updateDerslerFavoriteCount();
    if (savedOnly && !isFavorite) {
      renderResources();
      savedToggle.focus();
      return;
    }
    syncDerslerFavoriteButton(button, legacyId, title);
  });
  return button;
}

function isEmsileLesson(video) {
  return video?.courseId === "emsile" || video?.id?.startsWith("emsile-");
}

function setLessonTitle(element, video, fallback = video?.id) {
  if (isEmsileLesson(video)) {
    setTranslatedText(element, "dersler.label.emsileLesson", {
      number: video.number ?? video.id.slice("emsile-".length).padStart(2, "0")
    });
    return;
  }

  const course = videoCourses.find(({ id }) => id === video?.courseId);
  if (course) {
    setTranslatedText(element, "dersler.label.courseLesson", {
      course: course.title,
      number: video.number
    });
    return;
  }

  element.textContent = video?.title ?? fallback;
}

function getLessonContextTitle(video, fallback) {
  if (isEmsileLesson(video)) {
    return `Amsilah ${video.number ?? video.id.slice("emsile-".length).padStart(2, "0")}`;
  }

  const course = videoCourses.find(({ id }) => id === video?.courseId);
  return course
    ? `${course.title} ${video.number}`
    : video?.title ?? fallback;
}

function renderContinueWatching() {
  if (!progressStore) {
    continueWatching.hidden = true;
    continueWatchingList.replaceChildren();
    return;
  }

  const records = progressStore.list()
    .filter(({ completed, currentTime }) => !completed && currentTime > 0)
    .slice(0, 3);
  continueWatching.hidden = records.length === 0;
  continueWatchingList.replaceChildren(...records.map((record) => {
    const video = videosById.get(record.id);
    const item = document.createElement("li");
    item.className = "local-media-item";

    const copy = document.createElement("div");
    copy.className = "local-media-copy";
    const title = document.createElement("strong");
    setLessonTitle(title, video, record.id);
    const position = document.createElement("span");
    setTranslatedText(position, "dersler.label.resumeProgress", {
      current: formatTime(record.currentTime),
      duration: formatTime(record.duration)
    });
    copy.append(title, position);

    const resumeButton = document.createElement("button");
    resumeButton.className = "local-media-action";
    resumeButton.type = "button";
    setTranslatedText(resumeButton, "dersler.action.resume");
    resumeButton.addEventListener("click", () => resumeVideo(video));

    const removeButton = document.createElement("button");
    removeButton.className = "local-media-action local-media-remove";
    removeButton.type = "button";
    setTranslatedText(removeButton, "dersler.action.delete");
    setTranslatedAttribute(removeButton, "aria-label", "dersler.accessible.removeHistory", {
      title: getLessonContextTitle(video, record.id)
    });
    removeButton.addEventListener("click", () => {
      progressStore.remove(record.id);
      progressById.delete(record.id);
      renderContinueWatching();
      setVideoStatus(progressStatus, "dersler.status.historyRemoved", {
        title: getLessonContextTitle(video, record.id)
      });
    });

    const actions = document.createElement("div");
    actions.className = "local-media-actions";
    actions.append(resumeButton, removeButton);
    item.append(copy, actions);
    return item;
  }));
}

function resumeVideo(video) {
  if (!video) return;
  searchInput.value = "";
  syncCatalogRoute();
  categorySelect.value = video.courseId === "emsile"
    ? "Emsile"
    : videoCourses.find(({ id }) => id === video.courseId)?.title ?? "";
  renderResources();

  requestAnimationFrame(() => {
    const card = [...document.querySelectorAll("[data-video-id]")]
      .find((element) => element.dataset.videoId === video.id);
    if (!card) {
      setVideoStatus(progressStatus, "dersler.status.lessonUnavailable");
      return;
    }

    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.querySelector(".emsile-play-button")?.click();
  });
}

function trackVideoProgress(player, video, status) {
  if (!progressStore) return;
  let lastSavedAt = 0;

  player.addEventListener("loadedmetadata", () => {
    const saved = progressById.get(video.id);
    if (
      !saved ||
      saved.completed ||
      saved.currentTime <= 0 ||
      saved.currentTime >= player.duration - 2
    ) {
      return;
    }

    player.currentTime = saved.currentTime;
    lastSavedAt = saved.currentTime;
    setVideoStatus(status, "dersler.status.resumeFrom", {
      time: formatTime(saved.currentTime)
    });
  });

  const persist = (completed = false) => {
    const currentTime = player.currentTime;
    const duration = player.duration;
    if (
      !Number.isFinite(currentTime) ||
      currentTime < 5 ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      (!completed && currentTime - lastSavedAt < 12)
    ) {
      return;
    }

    try {
      const record = progressStore.save(video, { currentTime, duration, completed });
      progressById.set(video.id, record);
      lastSavedAt = currentTime;
      renderContinueWatching();
    } catch (error) {
      console.error(`Riwayat video ${video.id} gagal disimpan.`, error);
      setVideoStatus(status, "dersler.status.progressNotSaved");
    }
  };

  player.addEventListener("timeupdate", () => persist());
  player.addEventListener("ended", () => persist(true));
}

let activeMektubatPdfObjectUrl = null;
let mektubatPdfOpenRequest = 0;

function releaseMektubatPdfObjectUrl() {
  mektubatPdfOpenRequest += 1;
  mektubatPdfFrame.src = "about:blank";
  if (!activeMektubatPdfObjectUrl) return;
  URL.revokeObjectURL(activeMektubatPdfObjectUrl);
  activeMektubatPdfObjectUrl = null;
}

async function openSavedMektubatPdf(sourceId, title) {
  releaseMektubatPdfObjectUrl();
  const request = mektubatPdfOpenRequest;
  mektubatPdfDialogTitle.textContent = title;
  mektubatPdfFrame.title = translate("reader.pdf.title", { title });
  setVideoStatus(mektubatPdfDialogStatus, "reader.offline.opening");
  if (!mektubatPdfDialog.open) mektubatPdfDialog.showModal();

  try {
    const record = await offlinePdfStore.get(sourceId);
    if (!record) throw new Error(`Saved PDF ${sourceId} is not available.`);
    if (request !== mektubatPdfOpenRequest || !mektubatPdfDialog.open) return;
    activeMektubatPdfObjectUrl = URL.createObjectURL(record.blob);
    mektubatPdfFrame.src = activeMektubatPdfObjectUrl;
    setVideoStatus(mektubatPdfDialogStatus, "");
  } catch (error) {
    if (request !== mektubatPdfOpenRequest) return;
    console.error(`Offline PDF ${sourceId} could not be opened.`, error);
    setVideoStatus(mektubatPdfDialogStatus, "reader.offline.storageError");
  }
}

async function toggleMektubatPdfOffline(sourceId, file, button, status) {
  const isSaved = savedPdfIds.has(sourceId);
  const title = file.displayTitle ?? file.name;
  if (
    isSaved &&
    !window.confirm(translate("dersler.status.deleteConfirmation", { title }))
  ) {
    return;
  }

  button.disabled = true;
  try {
    if (isSaved) {
      await offlinePdfStore.remove(sourceId);
      savedPdfIds.delete(sourceId);
      setVideoStatus(status, "reader.offline.removed");
    } else {
      setVideoStatus(status, "reader.offline.saving");
      await offlinePdfStore.save(sourceId, {
        onProgress(progress) {
          if (progress.percent === null) {
            setVideoStatus(status, "reader.offline.saving");
            return;
          }
          setVideoStatus(status, "reader.offline.progress", {
            percent: String(progress.percent)
          });
        }
      });
      savedPdfIds.add(sourceId);
      setVideoStatus(status, "reader.offline.saved");
    }

    renderResources();
    await renderOfflineDownloads();
  } catch (error) {
    console.error(`Offline PDF action for ${sourceId} failed.`, error);
    setVideoStatus(
      status,
      /Ruang penyimpanan perangkat tidak cukup/i.test(error.message)
        ? "reader.offline.quotaError"
        : "reader.offline.error"
    );
    button.disabled = false;
  }
}

async function renderOfflineDownloads() {
  let videoRecords = [];
  let pdfRecords = [];
  let readError = false;
  try {
    if (offlineStore) videoRecords = await offlineStore.listSaved();
  } catch (error) {
    readError = true;
    console.error("Daftar video offline gagal dibaca.", error);
  }
  try {
    pdfRecords = await offlinePdfStore.listSaved();
  } catch (error) {
    readError = true;
    console.error("Daftar PDF offline gagal dibaca.", error);
  }

  savedPdfIds = new Set(pdfRecords.map(({ id }) => id));
  if (!offlinePdfListReady) {
    offlinePdfListReady = true;
    renderResources();
  }
  const records = [
    ...videoRecords.map((record) => ({ ...record, mediaType: "video" })),
    ...pdfRecords.map((record) => ({ ...record, mediaType: "pdf" }))
  ];
  try {
    const totalBytes = records.reduce((total, record) => total + record.sizeBytes, 0);
    if (records.length) {
      setVideoStatus(offlineDownloadSummary, "dersler.status.offlineSummary", {
        count: records.length,
        size: formatBytes(totalBytes)
      });
    } else {
      setVideoStatus(offlineDownloadSummary, "dersler.status.offlineEmpty");
    }
    if (readError) {
      setVideoStatus(offlineDownloadSummary, "dersler.status.downloadListError");
    }
    offlineDownloadList.replaceChildren(...records.map((record) => {
      const video = record.mediaType === "video" ? videosById.get(record.id) : null;
      const item = document.createElement("li");
      item.className = "local-media-item";

      const copy = document.createElement("div");
      copy.className = "local-media-copy";
      const title = document.createElement("strong");
      title.dir = "auto";
      if (video) {
        setLessonTitle(title, video, record.id);
      } else {
        title.textContent = record.title;
      }
      const size = document.createElement("span");
      size.textContent = formatBytes(record.sizeBytes);
      copy.append(title, size);

      if (record.mediaType === "pdf") {
        const openButton = document.createElement("button");
        openButton.className = "local-media-action";
        openButton.type = "button";
        setTranslatedText(openButton, "reader.offline.open");
        openButton.addEventListener("click", () => {
          void openSavedMektubatPdf(record.id, record.title);
        });
        item.append(copy, openButton);
      } else {
        item.append(copy);
      }

      const removeButton = document.createElement("button");
      removeButton.className = "local-media-action";
      removeButton.type = "button";
      setTranslatedText(removeButton, "dersler.action.delete");
      setTranslatedAttribute(removeButton, "aria-label", "dersler.accessible.removeDownload", {
        title: getLessonContextTitle(video, record.id)
      });
      removeButton.addEventListener("click", async () => {
        const displayTitle = video
          ? getLessonContextTitle(video, record.id)
          : record.title;
        if (!window.confirm(translate("dersler.status.deleteConfirmation", {
          title: displayTitle
        }))) return;
        try {
          if (video) {
            await offlineStore.remove(record.id);
            savedVideoIds.delete(record.id);
          } else {
            await offlinePdfStore.remove(record.id);
            savedPdfIds.delete(record.id);
          }
          setVideoStatus(offlineStatus, "dersler.status.downloadRemoved", {
            title: displayTitle
          });
          renderResources();
          await renderOfflineDownloads();
        } catch (error) {
          console.error(`Unduhan ${record.id} gagal dihapus.`, error);
          setVideoStatus(offlineDownloadSummary, "dersler.status.downloadDeleteError");
        }
      });
      item.append(removeButton);
      return item;
    }));
  } catch (error) {
    console.error("Daftar unduhan offline gagal dibaca.", error);
    setVideoStatus(offlineDownloadSummary, "dersler.status.downloadListError");
  }
}

function pauseOtherVideos(currentVideo) {
  for (const video of document.querySelectorAll("video")) {
    if (video !== currentVideo && !video.paused) {
      video.pause();
    }
  }
}

function releaseLocalVideo(video) {
  const objectUrl = video.dataset.objectUrl;
  if (!objectUrl) return;

  video.pause();
  video.removeAttribute("src");
  video.load();
  URL.revokeObjectURL(objectUrl);
  delete video.dataset.objectUrl;
}

function createPlayIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = '<path d="M8 5v14l11-7z" fill="currentColor"/>';
  return svg;
}

function createDownloadIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.innerHTML = '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>';
  return svg;
}

function createCardThumbnail({
  kitabTitle,
  arabicTitle,
  lessonNumber,
  titleText,
  onPlay,
  unavailable = false
}) {
  const thumb = document.createElement("div");
  thumb.className = "video-card-thumb";

  const pattern = document.createElement("div");
  pattern.className = "video-thumb-pattern";
  pattern.setAttribute("aria-hidden", "true");
  const cover = createDersCover(document, {
    title: titleText,
    arabicTitle,
    subjectId: kitabTitle
  });
  cover.className += " video-thumb-book-cover";

  const badgeKitab = document.createElement("span");
  badgeKitab.className = "video-thumb-badge";
  badgeKitab.textContent = kitabTitle;

  const durationBadge = document.createElement("span");
  durationBadge.className = "video-thumb-duration";
  setTranslatedText(durationBadge, "dersler.label.lessonShort");

  const overlay = document.createElement("div");
  overlay.className = "video-thumb-overlay";
  const playBtn = document.createElement("span");
  playBtn.className = "video-thumb-play-btn";
  playBtn.append(createPlayIcon());
  const unavailableIcon = document.createElement("span");
  unavailableIcon.className = "video-thumb-unavailable-icon";
  unavailableIcon.setAttribute("aria-hidden", "true");
  unavailableIcon.textContent = "!";

  const setUnavailable = (isUnavailable) => {
    thumb.classList.toggle("is-unavailable", isUnavailable);
    if (isUnavailable) {
      thumb.setAttribute("role", "img");
      thumb.setAttribute("tabindex", "-1");
      thumb.setAttribute("aria-disabled", "true");
      thumb.setAttribute(
        "aria-label",
        `${titleText}: ${translate("dersler.status.sourceUnavailable")}`
      );
      overlay.className = "video-thumb-overlay video-thumb-overlay-unavailable";
      overlay.replaceChildren(unavailableIcon);
      return;
    }
    thumb.setAttribute("role", "button");
    thumb.setAttribute("tabindex", "0");
    thumb.removeAttribute("aria-disabled");
    setTranslatedAttribute(thumb, "aria-label", "dersler.accessible.play", {
      title: titleText
    });
    overlay.className = "video-thumb-overlay";
    overlay.replaceChildren(playBtn);
  };

  thumb.append(pattern, cover, badgeKitab, durationBadge, overlay);
  setUnavailable(unavailable);

  const handleTrigger = (e) => {
    if (e.type === "click" || (e.type === "keydown" && (e.key === "Enter" || e.key === " "))) {
      e.preventDefault();
      if (thumb.getAttribute("aria-disabled") === "true") return;
      onPlay();
    }
  };
  thumb.addEventListener("click", handleTrigger);
  thumb.addEventListener("keydown", handleTrigger);

  return { element: thumb, setUnavailable };
}

function createVideoCard(video) {
  const card = document.createElement("article");
  card.className = "emsile-video-card";
  card.dataset.videoId = video.id;

  const lessonNumber = video.id.slice("emsile-".length).padStart(2, "0");
  const contextTitle = `Amsilah ${lessonNumber}`;

  const playerWrapper = document.createElement("div");
  playerWrapper.className = "emsile-player-wrapper";
  playerWrapper.hidden = true;

  const closePlayerButton = document.createElement("button");
  closePlayerButton.className = "emsile-close-player";
  closePlayerButton.type = "button";
  setTranslatedText(closePlayerButton, "dersler.dialog.close");

  const player = document.createElement("video");
  player.className = "emsile-player";
  player.controls = true;
  player.preload = "none";
  player.playsInline = true;
  setTranslatedAttribute(player, "aria-label", "dersler.accessible.player", {
    title: contextTitle
  });
  playerWrapper.append(closePlayerButton, player);

  const sourceUrl = getEmsileVideoUrl(video.id, MEDIA_BASE_URL);
  const sourceAvailable = isEmsileVideoAvailable(video, sourceUrl);

  const header = document.createElement("div");
  header.className = "emsile-video-card-heading";

  const number = document.createElement("span");
  number.className = "emsile-video-number";
  setTranslatedText(number, "dersler.label.lesson", { number: lessonNumber });

  const savedLabel = document.createElement("span");
  savedLabel.className = "emsile-saved-label";
  setTranslatedText(
    savedLabel,
    savedVideoIds.has(video.id) ? "dersler.label.savedOffline" : "dersler.label.video"
  );
  const availabilityLabel = document.createElement("span");
  availabilityLabel.className = "emsile-availability-label";
  availabilityLabel.setAttribute("role", "status");
  const availabilityIcon = document.createElement("span");
  availabilityIcon.className = "emsile-unavailable-icon";
  availabilityIcon.setAttribute("aria-hidden", "true");
  availabilityIcon.textContent = "!";
  const availabilityText = document.createElement("span");
  setTranslatedText(availabilityText, "dersler.status.sourceUnavailable");
  availabilityLabel.append(availabilityIcon, availabilityText);
  header.append(number, savedLabel, availabilityLabel);

  const title = document.createElement("h3");
  title.className = "emsile-video-title";
  setLessonTitle(title, video, contextTitle);

  const controls = document.createElement("div");
  controls.className = "emsile-video-actions";

  const playButton = document.createElement("button");
  playButton.className = "emsile-play-button";
  playButton.type = "button";
  setTranslatedAttribute(playButton, "aria-label", "dersler.accessible.play", {
    title: contextTitle
  });
  const playLabel = document.createElement("span");
  setTranslatedText(playLabel, "dersler.action.play");
  playButton.append(createPlayIcon(), playLabel);

  const saveButton = document.createElement("button");
  saveButton.className = "emsile-save-button";
  saveButton.type = "button";
  const favoriteButton = createDerslerFavoriteButton(video.id, contextTitle, "video");

  const status = document.createElement("p");
  status.className = "emsile-video-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  closePlayerButton.addEventListener("click", () => {
    releaseLocalVideo(player);
    playerWrapper.hidden = true;
    thumb.hidden = false;
    card.classList.remove("is-playing");
    setVideoStatus(status, "");
  });

  const syncButtons = () => {
    const saved = savedVideoIds.has(video.id);
    const playable = saved || sourceAvailable;
    card.classList.toggle("is-saved", saved);
    setTranslatedText(
      savedLabel,
      saved ? "dersler.label.savedOffline" : "dersler.label.video"
    );
    setTranslatedText(
      saveButton,
      saved ? "dersler.action.removeOffline" : "dersler.action.saveOffline"
    );
    setTranslatedAttribute(
      saveButton,
      "aria-label",
      saved ? "dersler.accessible.removeOffline" : "dersler.accessible.saveOffline",
      { title: contextTitle }
    );
    savedLabel.hidden = !sourceAvailable && !saved;
    availabilityLabel.hidden = sourceAvailable || saved;
    thumbnail.setUnavailable(!playable);
    saveButton.disabled = !offlineStore || !offlineReady || (!saved && !sourceAvailable);
    playButton.disabled = !playable;
  };

  async function playVideo() {
    setVideoStatus(status, "");
    let record = null;

    if (savedVideoIds.has(video.id) && offlineStore) {
      try {
        record = await offlineStore.get(video.id);
      } catch (error) {
        console.error(`Video offline ${video.id} gagal dibaca.`, error);
        setVideoStatus(status, "dersler.status.offlineNotOpen");
        return;
      }
    }

    if (!record && navigator.onLine === false) {
      setVideoStatus(status, "dersler.status.connectAndSave");
      return;
    }
    if (!record && !sourceAvailable) {
      setVideoStatus(status, "dersler.status.sourceUnavailable");
      return;
    }

    const source = record
      ? URL.createObjectURL(record.blob)
      : sourceUrl;
    if (!source) {
      setVideoStatus(status, "dersler.status.sourceUnavailable");
      return;
    }

    pauseOtherVideos(player);
    releaseLocalVideo(player);
    if (record) player.dataset.objectUrl = source;
    player.src = source;
    thumb.hidden = true;
    playerWrapper.hidden = false;
    card.classList.add("is-playing");
    try {
      await player.play();
      setVideoStatus(
        status,
        record ? "dersler.status.playingOffline" : "dersler.status.playingCloud"
      );
    } catch (error) {
      if (error?.name !== "NotAllowedError") {
        console.error(`Video ${video.id} gagal diputar.`, error);
        setVideoStatus(status, "dersler.status.playErrorFile");
      } else {
        setVideoStatus(status, "dersler.status.pressPlay");
      }
    }
  }

  const thumbnail = createCardThumbnail({
    kitabTitle: "Amsilah",
    arabicTitle: "الأمثلة",
    lessonNumber,
    titleText: contextTitle,
    onPlay: playVideo,
    unavailable: !sourceAvailable && !savedVideoIds.has(video.id)
  });
  const thumb = thumbnail.element;

  async function toggleOfflineSave() {
    if (!offlineStore) {
      setVideoStatus(status, "dersler.status.offlineStoreUnavailable");
      return;
    }

    saveButton.disabled = true;
    setVideoStatus(
      status,
      savedVideoIds.has(video.id)
        ? "dersler.status.downloadingRemove"
        : "dersler.status.downloadingPrepare"
    );
    try {
      if (savedVideoIds.has(video.id)) {
        await offlineStore.remove(video.id);
        savedVideoIds.delete(video.id);
        releaseLocalVideo(player);
        playerWrapper.hidden = true;
        thumb.hidden = false;
        card.classList.remove("is-playing");
        setVideoStatus(offlineStatus, "dersler.status.downloadRemoved", {
          title: contextTitle
        });
      } else {
        if (!sourceUrl) throw new Error("Sumber video belum dikonfigurasi.");

        const persistent = await navigator.storage?.persist?.();
        if (persistent === false) {
          setVideoStatus(
            offlineStatus,
            "dersler.status.storageMayEvict"
          );
        }

        await offlineStore.save(video, sourceUrl, {
          onProgress: ({ loaded, total, percent }) => {
            const progressText = percent === null
              ? formatBytes(loaded)
              : `${percent}%`;
            setVideoStatus(status, "dersler.status.downloadProgress", {
              progress: progressText
            });
          }
        });
        savedVideoIds.add(video.id);
        setVideoStatus(offlineStatus, "dersler.status.savedOnDevice", {
          title: contextTitle
        });
      }
      syncButtons();
      await renderOfflineDownloads();
      renderResources();
    } catch (error) {
      console.error(`Penyimpanan offline ${video.id} gagal.`, error);
      const message = error?.name === "QuotaExceededError"
        ? "dersler.status.quotaExceeded"
        : "dersler.status.saveError";
      setVideoStatus(status, message);
      saveButton.disabled = false;
    }
  }

  playButton.addEventListener("click", playVideo);
  saveButton.addEventListener("click", toggleOfflineSave);
  player.addEventListener("error", () => {
    const error = player.error;
    console.error(`Pemutar video ${video.id} melaporkan kesalahan.`, error);
    setVideoStatus(status, "dersler.status.playErrorFile");
  });
  trackVideoProgress(player, video, status);

  controls.append(playButton, favoriteButton, saveButton);
  card.append(thumb, header, title, playerWrapper, controls, status);
  syncButtons();
  return card;
}

let renderedEmsileVideoIds = "";

function renderEmsileVideos(videos) {
  emsileCollection.hidden = videos.length === 0;
  if (searchInput.value.trim() || categorySelect.value) {
    emsileCollection.open = videos.length > 0;
  }
  const videoIds = videos.map(({ id }) => id).join("|");
  if (!emsileCollection.open) {
    for (const player of videoList.querySelectorAll("video")) releaseLocalVideo(player);
    videoList.replaceChildren();
    renderedEmsileVideoIds = "";
    return;
  }
  if (renderedEmsileVideoIds === videoIds) return;
  for (const player of videoList.querySelectorAll("video")) releaseLocalVideo(player);
  videoList.replaceChildren(...videos.map(createVideoCard));
  renderedEmsileVideoIds = videoIds;
}

emsileCollection.addEventListener("toggle", () => {
  renderEmsileVideos(emsileVideosForView);
});

function renderCourseLessonPage(lessons, course, page, grid, navigation) {
  const pageCount = Math.ceil(lessons.length / coursePageSize);
  const currentPage = Math.max(0, Math.min(page, pageCount - 1));
  if (grid.dataset.page === String(currentPage)) return;

  const firstLesson = currentPage * coursePageSize;
  const pageLessons = lessons.slice(firstLesson, firstLesson + coursePageSize);
  grid.replaceChildren(...pageLessons.map((lesson) => createCourseLessonCard(lesson, course)));
  grid.dataset.page = String(currentPage);
  navigation.replaceChildren();
  if (pageCount < 2) return;

  const previous = document.createElement("button");
  previous.className = "mektubat-pagination-button";
  previous.type = "button";
  previous.dataset.coursePage = String(currentPage - 1);
  previous.disabled = currentPage === 0;
  setTranslatedText(previous, "dersler.action.previous");

  const status = document.createElement("span");
  setTranslatedText(status, "dersler.label.lessonRange", {
    start: firstLesson + 1,
    end: firstLesson + pageLessons.length,
    total: lessons.length
  });

  const next = document.createElement("button");
  next.className = "mektubat-pagination-button";
  next.type = "button";
  next.dataset.coursePage = String(currentPage + 1);
  next.disabled = currentPage === pageCount - 1;
  setTranslatedText(next, "dersler.action.next");
  navigation.append(previous, status, next);
}

function openCourseVideo(lesson, mediaUrl, downloadUrl) {
  drivePlayerTitle.textContent = lesson.title;

  const player = document.createElement("video");
  player.className = "drive-video-frame";
  player.src = mediaUrl;
  player.controls = true;
  player.preload = "metadata";
  player.playsInline = true;
  setTranslatedAttribute(player, "aria-label", "dersler.accessible.player", {
    title: lesson.title
  });

  const children = [player];
  if (downloadUrl) {
    const downloadLink = document.createElement("a");
    downloadLink.className = "emsile-save-button";
    downloadLink.href = downloadUrl;
    downloadLink.download = `${lesson.title}.mp4`;
    setTranslatedText(downloadLink, "dersler.action.downloadVideo");
    setTranslatedAttribute(downloadLink, "aria-label", "dersler.accessible.downloadVideo", {
      title: lesson.title
    });
    children.push(downloadLink);
  }

  driveVideoDialogContent.replaceChildren(...children);
  if (!driveVideoDialog.open) driveVideoDialog.showModal();
}

drivePlayerClose.addEventListener("click", () => driveVideoDialog.close());
driveVideoDialog.addEventListener("close", () => {
  driveVideoDialogContent.replaceChildren();
});
mektubatPdfDialogClose.addEventListener("click", () => mektubatPdfDialog.close());
mektubatPdfDialog.addEventListener("close", () => {
  releaseMektubatPdfObjectUrl();
  setVideoStatus(mektubatPdfDialogStatus, "");
});

function createCourseLessonCard(lesson, course) {
  const card = document.createElement("article");
  card.className = "emsile-video-card";
  card.dataset.videoId = lesson.id;

  const lessonNumStr = String(lesson.number).padStart(2, "0");
  const cardTitle = `${course.title} ${lesson.number}`;

  const playerWrapper = document.createElement("div");
  playerWrapper.className = "emsile-player-wrapper";
  playerWrapper.hidden = true;

  const closePlayerButton = document.createElement("button");
  closePlayerButton.className = "emsile-close-player";
  closePlayerButton.type = "button";
  setTranslatedText(closePlayerButton, "dersler.dialog.close");

  const player = document.createElement("video");
  player.className = "emsile-player";
  player.controls = true;
  player.preload = "none";
  player.playsInline = true;
  setTranslatedAttribute(player, "aria-label", "dersler.accessible.player", {
    title: cardTitle
  });
  playerWrapper.append(closePlayerButton, player);

  const mediaUrl = getVideoMediaUrl(
    lesson,
    COURSE_MEDIA_BASE_URL,
    KITAP_MEDIA_BASE_URL,
    KITAP_PRIMARY_MEDIA_BASE_URL,
    KITAP_THIRD_MEDIA_BASE_URL
  );
  const downloadUrl = getVideoDownloadUrl(
    lesson,
    COURSE_MEDIA_BASE_URL,
    KITAP_MEDIA_BASE_URL,
    KITAP_PRIMARY_MEDIA_BASE_URL,
    KITAP_THIRD_MEDIA_BASE_URL
  );

  const status = document.createElement("p");
  status.className = "emsile-video-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const startPlayback = async () => {
    setVideoStatus(status, "");
    if (playerWrapper.hidden || !player.src) {
      let record = null;
      if (savedVideoIds.has(lesson.id) && offlineStore) {
        try {
          record = await offlineStore.get(lesson.id);
        } catch (error) {
          console.error(`Video offline ${lesson.id} gagal dibaca.`, error);
          setVideoStatus(status, "dersler.status.offlineNotOpen");
          return;
        }
      }

      if (!record && navigator.onLine === false) {
        setVideoStatus(status, "dersler.status.connectOrSave");
        return;
      }

      const source = record ? URL.createObjectURL(record.blob) : mediaUrl;
      if (!source) {
        setVideoStatus(status, "dersler.status.sourceUnavailable");
        return;
      }

      pauseOtherVideos(player);
      releaseLocalVideo(player);
      if (record) player.dataset.objectUrl = source;
      player.src = source;
      thumb.hidden = true;
      playerWrapper.hidden = false;
      card.classList.add("is-playing");
    }
    try {
      await player.play();
      setVideoStatus(
        status,
        player.dataset.objectUrl
          ? "dersler.status.playingOffline"
          : "dersler.status.playingCloud"
      );
    } catch (error) {
      if (error?.name !== "NotAllowedError") {
        console.error(`Video ${lesson.id} gagal diputar.`, error);
        setVideoStatus(status, "dersler.status.playErrorConnection");
      } else {
        setVideoStatus(status, "dersler.status.pressPlay");
      }
    }
  };

  const { element: thumb } = createCardThumbnail({
    kitabTitle: course.title,
    arabicTitle: course.arabicTitle,
    lessonNumber: lessonNumStr,
    titleText: cardTitle,
    onPlay: startPlayback
  });

  const header = document.createElement("div");
  header.className = "emsile-video-card-heading";

  const number = document.createElement("span");
  number.className = "emsile-video-number";
  setTranslatedText(number, "dersler.label.lesson", { number: lessonNumStr });

  const label = document.createElement("span");
  label.className = "emsile-saved-label";
  setTranslatedText(label, "dersler.label.video");
  header.append(number, label);

  const title = document.createElement("h3");
  title.className = "emsile-video-title";
  setTranslatedText(title, "dersler.label.courseLesson", {
    course: course.title,
    number: lesson.number
  });

  const controls = document.createElement("div");
  controls.className = "emsile-video-actions";

  const playButton = document.createElement("button");
  playButton.className = "emsile-play-button";
  playButton.type = "button";
  setTranslatedAttribute(playButton, "aria-label", "dersler.accessible.play", {
    title: cardTitle
  });
  const playLabel = document.createElement("span");
  setTranslatedText(playLabel, "dersler.action.play");
  playButton.append(createPlayIcon(), playLabel);

  const downloadLink = document.createElement("a");
  downloadLink.className = "emsile-save-button";
  const downloadLabel = document.createElement("span");
  setTranslatedText(downloadLabel, "dersler.action.downloadVideo");
  downloadLink.append(createDownloadIcon(), downloadLabel);

  const saveButton = document.createElement("button");
  saveButton.className = "emsile-save-button";
  saveButton.type = "button";
  const favoriteButton = createDerslerFavoriteButton(lesson.id, cardTitle, "video");

  const syncOfflineButton = () => {
    const saved = savedVideoIds.has(lesson.id);
    card.classList.toggle("is-saved", saved);
    setTranslatedText(label, saved ? "dersler.label.savedOffline" : "dersler.label.video");
    setTranslatedText(
      saveButton,
      saved ? "dersler.action.removeOffline" : "dersler.action.saveOffline"
    );
    setTranslatedAttribute(
      saveButton,
      "aria-label",
      saved ? "dersler.accessible.removeOffline" : "dersler.accessible.saveOffline",
      { title: cardTitle }
    );
    playButton.disabled = !mediaUrl && !saved;
    saveButton.disabled =
      !offlineStore || !offlineReady || (!saved && !mediaUrl);
  };

  const toggleOfflineSave = async () => {
    if (!offlineStore) {
      setVideoStatus(status, "dersler.status.offlineStoreUnavailable");
      return;
    }

    saveButton.disabled = true;
    try {
      if (savedVideoIds.has(lesson.id)) {
        await offlineStore.remove(lesson.id);
        savedVideoIds.delete(lesson.id);
        releaseLocalVideo(player);
        playerWrapper.hidden = true;
        thumb.hidden = false;
        card.classList.remove("is-playing");
        setVideoStatus(offlineStatus, "dersler.status.downloadRemoved", {
          title: cardTitle
        });
      } else {
        if (!mediaUrl) throw new Error("Sumber video belum dikonfigurasi.");

        const persistent = await navigator.storage?.persist?.();
        if (persistent === false) {
          setVideoStatus(
            offlineStatus,
            "dersler.status.storageMayEvict"
          );
        }

        await offlineStore.save(lesson, mediaUrl, {
          onProgress: ({ loaded, percent }) => {
            setVideoStatus(
              status,
              "dersler.status.downloadProgress",
              { progress: percent === null ? formatBytes(loaded) : `${percent}%` }
            );
          }
        });
        savedVideoIds.add(lesson.id);
        setVideoStatus(offlineStatus, "dersler.status.savedOnDevice", {
          title: cardTitle
        });
      }

      syncOfflineButton();
      await renderOfflineDownloads();
      renderResources();
    } catch (error) {
      console.error(`Penyimpanan offline ${lesson.id} gagal.`, error);
      setVideoStatus(
        status,
        error?.name === "QuotaExceededError"
          ? "dersler.status.quotaExceeded"
          : "dersler.status.saveError"
      );
      saveButton.disabled = false;
    }
  };

  closePlayerButton.addEventListener("click", () => {
    releaseLocalVideo(player);
    playerWrapper.hidden = true;
    thumb.hidden = false;
    card.classList.remove("is-playing");
    setVideoStatus(status, "");
  });

  playButton.addEventListener("click", startPlayback);
  if (mediaUrl) {
    downloadLink.href = downloadUrl || mediaUrl;
    downloadLink.setAttribute("download", `${course.title}-Pelajaran-${lesson.number}.mp4`);
    setTranslatedAttribute(downloadLink, "aria-label", "dersler.accessible.downloadVideo", {
      title: cardTitle
    });
  } else {
    const saved = savedVideoIds.has(lesson.id);
    setTranslatedText(
      playButton,
      saved ? "dersler.action.play" : "dersler.status.waitingCloud"
    );
    setTranslatedAttribute(
      playButton,
      "aria-label",
      saved ? "dersler.accessible.play" : "dersler.status.waitingCloud",
      saved ? { title: cardTitle } : {}
    );
    downloadLink.classList.add("is-disabled");
    downloadLink.setAttribute("aria-disabled", "true");
    setVideoStatus(status, "dersler.status.waitingUpload");
  }

  player.addEventListener("error", () => {
    console.error(`Pemutar video ${lesson.id} melaporkan kesalahan.`, player.error);
    setVideoStatus(status, "dersler.status.playErrorFile");
  });
  trackVideoProgress(player, lesson, status);

  saveButton.addEventListener("click", toggleOfflineSave);
  controls.append(playButton, downloadLink, favoriteButton, saveButton);
  card.append(thumb, header, title, playerWrapper, controls, status);
  syncOfflineButton();
  return card;
}

function renderVideoCourses(lessons) {
  const expandedCourses = new Set(
    [...driveVideoCourses.querySelectorAll("details[data-course-id]")]
      .filter((group) => group.open)
      .map((group) => group.dataset.courseId)
  );
  for (const group of driveVideoCourses.querySelectorAll("details[data-course-id]")) {
    courseRenderObserver?.unobserve(group);
  }
  for (const player of driveVideoCourses.querySelectorAll("video")) releaseLocalVideo(player);
  driveVideoCourses.replaceChildren();
  driveVideoCourses.hidden = lessons.length === 0;

  for (const course of videoCourses) {
    const courseLessonsForView = lessons.filter(({ courseId }) => courseId === course.id);
    if (!courseLessonsForView.length) continue;

    const group = document.createElement("details");
    group.className = "drive-video-course lesson-collection-disclosure";
    group.dataset.courseId = course.id;
    const hasActiveFilter = Boolean(searchInput.value.trim() || categorySelect.value);
    group.open = hasActiveFilter
      ? courseLessonsForView.length > 0
      : expandedCourses.has(course.id);

    const summary = document.createElement("summary");
    summary.className = "drive-video-course-summary";
    const cover = createDersCover(document, {
      title: course.title,
      arabicTitle: course.arabicTitle,
      subjectId: course.id
    });
    cover.className += " drive-video-course-cover";
    const copy = document.createElement("span");
    copy.className = "drive-video-course-copy";

    const title = document.createElement("span");
    title.className = "drive-video-course-title";
    setTranslatedText(title, "dersler.label.kitabCourse", { title: course.title });

    const description = document.createElement("span");
    description.className = "drive-video-course-description";
    description.textContent = course.description[getLocale()] ?? course.description.id;
    copy.append(title, description);

    const count = document.createElement("span");
    count.className = "drive-video-course-count";
    setTranslatedText(count, "dersler.label.lessonCount", {
      count: courseLessonsForView.length
    });
    summary.append(cover, copy, count);

    const grid = document.createElement("div");
    grid.className = "emsile-video-grid drive-video-grid";
    const navigation = document.createElement("div");
    navigation.className = "mektubat-pagination";
    group.append(summary, grid, navigation);
    driveVideoCourses.append(group);
    courseRenderTargets.set(group, {
      lessons: courseLessonsForView,
      course,
      grid,
      navigation
    });
    group.addEventListener("toggle", () => {
      if (group.open) {
        if (courseRenderObserver) {
          courseRenderObserver.observe(group);
        } else {
          renderCourseLessonPage(
            courseLessonsForView,
            course,
            coursePageById.get(course.id) ?? 0,
            grid,
            navigation
          );
        }
      } else {
        courseRenderObserver?.unobserve(group);
      }
    });
    if (group.open) {
      if (courseRenderObserver) {
        courseRenderObserver.observe(group);
      } else {
        renderCourseLessonPage(
          courseLessonsForView,
          course,
          coursePageById.get(course.id) ?? 0,
          grid,
          navigation
        );
      }
    }
  }
}

driveVideoCourses.addEventListener("click", (event) => {
  const button = event.target.closest("[data-course-page]");
  if (!button || button.disabled || !driveVideoCourses.contains(button)) return;
  const group = button.closest("details[data-course-id]");
  const target = courseRenderTargets.get(group);
  if (!target) return;
  const courseId = target.course.id;
  coursePageById.set(courseId, Number(button.dataset.coursePage));
  renderCourseLessonPage(
    target.lessons,
    target.course,
    coursePageById.get(courseId),
    target.grid,
    target.navigation
  );
});

if (toggleAllCoursesButton) {
  toggleAllCoursesButton.addEventListener("click", () => {
    const courses = driveVideoCourses.querySelectorAll("details.drive-video-course");
    const anyClosed = Array.from(courses).some((details) => !details.open);
    for (const details of courses) {
      details.open = anyClosed;
    }
    setTranslatedText(
      toggleAllCoursesButton,
      anyClosed ? "dersler.courses.closeAll" : "dersler.courses.openAll"
    );
  });
}

function syncPills(selectedCategory) {
  if (!filterPillsContainer) return;
  for (const pill of filterPillsContainer.querySelectorAll(".lesson-pill")) {
    const cat = pill.dataset.category ?? "";
    pill.classList.toggle("is-active", cat === selectedCategory);
  }
}

if (filterPillsContainer) {
  filterPillsContainer.addEventListener("click", (event) => {
    const pill = event.target.closest(".lesson-pill");
    if (!pill) return;
    const cat = pill.dataset.category ?? "";
    categorySelect.value = cat;
    coursePageById.clear();
    renderResources();
  });
}

function renderMektubatPdfCourses(collections, hasActiveFilter) {
  const expandedCollections = new Set(
    [...mektubatKirkManaCourses.querySelectorAll("details[data-mektubat-collection]")]
      .filter((group) => group.open)
      .map((group) => group.dataset.mektubatCollection)
  );
  mektubatKirkManaCourses.replaceChildren();
  mektubatKirkManaCourses.hidden = collections.length === 0;

  for (const collection of collections) {
    const pageCount = Math.ceil(collection.files.length / mektubatPageSize);
    const page = Math.min(mektubatPageByCollection.get(collection.id) ?? 0, pageCount - 1);
    mektubatPageByCollection.set(collection.id, page);

    const section = document.createElement("details");
    section.className = "drive-video-course lesson-collection-disclosure mektubat-pdf-course";
    section.dataset.mektubatCollection = collection.id;
    section.open = hasActiveFilter || expandedCollections.has(collection.id);

    const summary = document.createElement("summary");
    summary.className = "drive-video-course-summary mektubat-pdf-summary";
    const cover = createDersCover(document, { title: collection.title });
    cover.className += " drive-video-course-cover";
    const copy = document.createElement("span");
    copy.className = "drive-video-course-copy";
    const title = document.createElement("span");
    title.className = "drive-video-course-title";
    title.textContent = collection.title;
    const count = document.createElement("span");
    count.className = "drive-video-course-count";
    setTranslatedText(count, "dersler.label.pdfCount", {
      count: collection.files.length
    });
    copy.append(title);
    summary.append(cover, copy, count);

    const content = document.createElement("div");
    content.className = "lesson-collection-content";
    const note = document.createElement("p");
    note.className = "mektubat-pdf-note";
    setTranslatedText(note, "dersler.status.pdfNote");

    const list = document.createElement("ul");
    list.className = "lesson-list mektubat-pdf-list";
    const firstFile = page * mektubatPageSize;
    for (const file of collection.files.slice(firstFile, firstFile + mektubatPageSize)) {
      const item = document.createElement("li");
      item.className = "mektubat-pdf-item";
      const fileHeading = document.createElement("div");
      fileHeading.className = "mektubat-pdf-heading";
      const fileName = document.createElement("h3");
      fileName.className = "mektubat-pdf-title";
      fileName.dir = "auto";
      fileName.textContent = file.displayTitle;
      const volumeLabel = document.createElement("span");
      volumeLabel.className = "mektubat-pdf-volume";
      volumeLabel.textContent = file.sourceVolumeTitle.replace("Mektubat Kırk Mana — ", "");
      fileHeading.append(fileName, volumeLabel);

      const actions = document.createElement("div");
      actions.className = "mektubat-pdf-actions";
      const sourceId = `mektubat:${file.key}`;
      const pdfUrl = getMektubatPdfUrl(file.key, KITAP_MEDIA_BASE_URL);
      const downloadUrl = getMektubatPdfUrl(file.key, KITAP_MEDIA_BASE_URL, true);
      if (pdfUrl && downloadUrl) {
        const openLink = document.createElement("a");
        openLink.className = "lesson-link";
        const savedOffline = savedPdfIds.has(sourceId);
        openLink.href = savedOffline ? "#mektubat-pdf-dialog" : pdfUrl;
        if (savedOffline) {
          setTranslatedText(openLink, "reader.offline.open");
          openLink.addEventListener("click", (event) => {
            event.preventDefault();
            void openSavedMektubatPdf(sourceId, file.displayTitle);
          });
        } else {
          openLink.target = "_blank";
          openLink.rel = "noopener noreferrer";
          setTranslatedText(openLink, "dersler.action.openPdf");
        }
        setTranslatedAttribute(openLink, "aria-label", "dersler.accessible.openPdf", {
          title: file.name
        });

        const downloadLink = document.createElement("a");
        downloadLink.className = "lesson-link mektubat-pdf-download";
        downloadLink.href = downloadUrl;
        downloadLink.download = file.name;
        setTranslatedText(downloadLink, "dersler.action.download");
        setTranslatedAttribute(downloadLink, "aria-label", "dersler.accessible.downloadPdf", {
          title: file.name
        });
        const saveButton = document.createElement("button");
        saveButton.className = "lesson-link mektubat-pdf-offline";
        saveButton.type = "button";
        saveButton.disabled = !offlinePdfListReady || !offlinePdfStore.canSave(sourceId);
        setTranslatedText(
          saveButton,
          !offlinePdfStore.canSave(sourceId)
            ? "reader.offline.unavailable"
            : savedOffline
              ? "reader.offline.remove"
              : "reader.offline.save"
        );
        const offlineStatus = document.createElement("span");
        offlineStatus.className = "mektubat-pdf-offline-status";
        offlineStatus.setAttribute("role", "status");
        offlineStatus.setAttribute("aria-live", "polite");
        saveButton.addEventListener("click", () => {
          void toggleMektubatPdfOffline(sourceId, file, saveButton, offlineStatus);
        });
        actions.append(openLink, downloadLink, saveButton, offlineStatus);
      } else {
        const unavailable = document.createElement("span");
        unavailable.className = "mektubat-pdf-unavailable";
        setTranslatedText(unavailable, "dersler.label.pdfUnavailable");
        actions.append(unavailable);
      }
      actions.append(
        createDerslerFavoriteButton(file.key, file.displayTitle, "pdf", sourceId)
      );

      item.append(fileHeading, actions);
      list.append(item);
    }

    const navigation = document.createElement("nav");
    navigation.className = "mektubat-pagination";
    setTranslatedAttribute(
      navigation,
      "aria-label",
      "dersler.accessible.fileNavigation",
      { title: collection.title }
    );
    const previous = document.createElement("button");
    previous.className = "mektubat-pagination-button";
    previous.type = "button";
    setTranslatedText(previous, "dersler.action.previous");
    previous.disabled = page === 0;
    previous.addEventListener("click", () => {
      mektubatPageByCollection.set(collection.id, page - 1);
      renderResources();
    });

    const status = document.createElement("span");
    const lastFile = Math.min(firstFile + mektubatPageSize, collection.files.length);
    setTranslatedText(status, "dersler.label.fileRange", {
      start: firstFile + 1,
      end: lastFile,
      total: collection.files.length
    });
    status.setAttribute("aria-live", "polite");

    const next = document.createElement("button");
    next.className = "mektubat-pagination-button";
    next.type = "button";
    setTranslatedText(next, "dersler.action.next");
    next.disabled = page >= pageCount - 1;
    next.addEventListener("click", () => {
      mektubatPageByCollection.set(collection.id, page + 1);
      renderResources();
    });
    navigation.append(previous, status, next);
    content.append(note, list, navigation);
    section.append(summary, content);
    mektubatKirkManaCourses.append(section);
  }
}

function renderResources() {
  const category = categorySelect.value;
  const isTelegramFilter = category === "telegram";
  syncPills(category);

  const resourceCategory = (category === "Emsile" || videoCourses.some(({ title }) => title === category))
    ? "__none__"
    : (isTelegramFilter ? "" : category);

  const filteredResources = filterTelegramResources(telegramResources, {
    query: searchInput.value,
    category: resourceCategory
  }).filter(({ id }) => isDerslerFavoriteVisible(id));
  const filteredVideos = isTelegramFilter ? [] : filterEmsileVideos(emsileVideos, {
    query: searchInput.value,
    category
  }).filter(({ id }) => isDerslerFavoriteVisible(id));
  emsileVideosForView = filteredVideos;
  const filteredCourseLessons = isTelegramFilter ? [] : filterVideoLessons(courseLessons, {
    query: searchInput.value,
    category
  }).filter(({ id }) => isDerslerFavoriteVisible(id));
  const filteredMektubatCollections = isTelegramFilter
    ? []
    : filterMektubatPdfCollections({
      query: searchInput.value,
      category,
      volume: category === "Mektubat KIRK MANA" ? mektubatVolumeFilter.value : "",
      mektubQuery: category === "Mektubat KIRK MANA" ? mektubatNumberSearch.value : ""
    }).map((collection) => ({
      ...collection,
      files: collection.files.filter(({ key }) =>
        isDerslerFavoriteVisible(`mektubat:${key}`)
      )
    })).filter(({ files }) => files.length > 0);
  const filteredMektubatCount = filteredMektubatCollections.reduce(
    (total, collection) => total + collection.files.length,
    0
  );

  const groups = groupTelegramResources(filteredResources);
  const expandedTelegramGroups = new Set(
    [...groupsContainer.querySelectorAll("details[data-resource-category]")]
      .filter((group) => group.open)
      .map((group) => group.dataset.resourceCategory)
  );
  const hasActiveFilter = Boolean(searchInput.value.trim() || category || savedOnly);
  mektubatSearchTools.hidden = category !== "Mektubat KIRK MANA";
  const visibleItems =
    filteredResources.length +
    filteredVideos.length +
    filteredCourseLessons.length +
    filteredMektubatCount;

  setTranslatedText(resultCount, "dersler.label.itemCount", {
    visible: visibleItems,
    total: totalItems
  });
  emptyState.hidden = visibleItems > 0;
  setTranslatedText(
    emptyTitle,
    savedOnly ? "dersler.favorite.emptyTitle" : "dersler.empty.title"
  );
  setTranslatedText(
    emptyBody,
    savedOnly ? "dersler.favorite.emptyBody" : "dersler.empty.body"
  );
  groupsContainer.hidden = filteredResources.length === 0;
  groupsContainer.replaceChildren();
  renderEmsileVideos(filteredVideos);
  renderVideoCourses(filteredCourseLessons);
  renderMektubatPdfCourses(filteredMektubatCollections, hasActiveFilter);

  for (const group of groups) {
    const section = document.createElement("details");
    section.className = "drive-video-course lesson-collection-disclosure telegram-resource-group";
    section.dataset.resourceCategory = group.category;
    section.setAttribute("aria-label", group.category);
    section.open = hasActiveFilter
      ? group.resources.length > 0
      : expandedTelegramGroups.has(group.category);

    const summary = document.createElement("summary");
    summary.className = "drive-video-course-summary";
    const cover = createDersCover(document, { title: group.category });
    cover.className += " drive-video-course-cover";
    const copy = document.createElement("span");
    copy.className = "drive-video-course-copy";
    const title = document.createElement("span");
    title.className = "drive-video-course-title";
    title.textContent = group.category;
    const count = document.createElement("span");
    count.className = "drive-video-course-count";
    setTranslatedText(count, "dersler.label.collectionCount", {
      count: group.resources.length
    });
    copy.append(title);
    summary.append(cover, copy, count);

    const list = document.createElement("ul");
    list.className = "lesson-list";

    for (const resource of group.resources) {
      const item = document.createElement("li");
      item.className = "lesson-item";

      const copy = document.createElement("div");
      copy.className = "lesson-copy";
      const resourceTitle = document.createElement("h3");
      resourceTitle.className = "lesson-title";
      resourceTitle.dir = "auto";
      resourceTitle.textContent = resource.title;
      copy.append(resourceTitle);

      const action = document.createElement("a");
      action.className = "lesson-link";
      const actionKey = resource.title === "Mektubat 1-cilt ses kaydı"
        ? "dersler.action.openLesson"
        : resource.title === "Diğer kitaplar"
          ? "dersler.action.openKitab"
          : "dersler.action.openVideoLesson";
      setTranslatedText(action, actionKey);
      const ariaKey = resource.title === "Mektubat 1-cilt ses kaydı"
        ? "dersler.accessible.openLesson"
        : resource.title === "Diğer kitaplar"
          ? "dersler.accessible.openKitab"
          : "dersler.accessible.openVideoLesson";
      setTranslatedAttribute(action, "aria-label", ariaKey, {
        title: resource.title
      });

      if (isSafeTelegramLink(resource.url)) {
        action.href = resource.url;
        action.target = "_blank";
        action.rel = "noopener noreferrer";
      } else {
        action.removeAttribute("href");
        action.setAttribute("aria-disabled", "true");
        setTranslatedText(action, "dersler.action.unavailable");
        action.classList.add("is-unavailable");
      }

      const actions = document.createElement("div");
      actions.className = "lesson-actions";
      actions.append(
        action,
        createDerslerFavoriteButton(resource.id, resource.title, "collection")
      );
      item.append(copy, actions);
      list.append(item);
    }

    section.append(summary, list);
    groupsContainer.append(section);
  }
}

function queueResourceSearch() {
  window.clearTimeout(resourceSearchTimer);
  resourceSearchTimer = window.setTimeout(() => {
    coursePageById.clear();
    renderResources();
  }, 60);
}

searchInput.addEventListener("input", () => {
  syncCatalogRoute();
  queueResourceSearch();
});
categorySelect.addEventListener("change", () => {
  coursePageById.clear();
  renderResources();
});
savedToggle.addEventListener("click", () => {
  savedOnly = !savedOnly;
  savedToggle.setAttribute("aria-pressed", String(savedOnly));
  syncCatalogRoute();
  coursePageById.clear();
  renderResources();
});
window.addEventListener("storage", (event) => {
  if (event.key !== "maktabah-saved-items-v1" && event.key !== null) return;
  try {
    derslerFavoriteIds = new Set(
      listSavedItems()
        .filter(({ type }) => type === "dersler-item")
        .map(getLegacyDerslerFavoriteId)
        .filter(Boolean)
    );
    updateDerslerFavoriteCount();
    renderResources();
  } catch (error) {
    console.error("Favorit Dersler lintas-tab tidak dapat dimuat.", error);
    announceDersler("dersler.favorite.storageWarning");
  }
});
mektubatVolumeFilter.addEventListener("change", () => {
  coursePageById.clear();
  renderResources();
});
mektubatNumberSearch.addEventListener("input", queueResourceSearch);
resetButton.addEventListener("click", () => {
  window.clearTimeout(resourceSearchTimer);
  searchInput.value = "";
  savedOnly = false;
  savedToggle.setAttribute("aria-pressed", "false");
  categorySelect.value = "";
  mektubatVolumeFilter.value = "";
  mektubatNumberSearch.value = "";
  syncCatalogRoute();
  coursePageById.clear();
  renderResources();
  searchInput.focus();
});

renderResources();
renderContinueWatching();
renderOfflineDownloads();
loadOfflinePdfCatalog();
registerOfflineShell((error) => {
  setVideoStatus(
    offlineStatus,
    "dersler.status.pageNotReady"
  );
  console.error("PWA shell registration callback.", error);
});

if (!("serviceWorker" in navigator)) {
  setVideoStatus(offlineStatus, "dersler.status.browserNoOffline");
}

if (!offlineStore) {
  setVideoStatus(offlineStatus, "dersler.status.offlineStoreUnavailable");
} else {
  offlineStore.listIds().then((ids) => {
    savedVideoIds = new Set(ids);
    offlineReady = true;
    renderResources();
    return renderOfflineDownloads();
  }).catch((error) => {
    console.error("Daftar video offline gagal dibaca.", error);
    setVideoStatus(offlineStatus, "dersler.status.offlineUnreadable");
  });
}
