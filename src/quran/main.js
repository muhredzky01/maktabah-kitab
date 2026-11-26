import {
  formatNumber as defaultFormatNumber,
  translate as defaultTranslate
} from "../i18n.js";
import { createQuranDataClient } from "./data.js";
import { mountQuranBookmarks } from "./bookmarksView.js";
import { mountQuranCatalog } from "./catalogView.js";
import { mountQuranCompare } from "./compareView.js";
import { mountQuranJuz } from "./juzView.js";
import { parseQuranReference, parseQuranRoute } from "./domain.js";
import {
  createLastReadRecorder,
  formatAyahCopyText,
  limitInitialVerses,
  MAX_VERSE_PAGES,
  mergeVersePages,
  mountQuranReader,
  shouldShowBasmalah,
  VERSE_PAGE_SIZE
} from "./reader.js";
import { searchQuranIndex } from "./search.js";
import { mountQuranSearch } from "./searchView.js";
import { createQuranStore } from "./storage.js";
import { isSavedItem, setSavedItem } from "../savedItems.js";
import { mountQuranTafsir } from "./tafsirView.js";

export const QURAN_PROMOTED_SURAH_IDS = [2, 36, 67, 55, 56, 18, 73];
// QUR-008: Ayat Kursi must open the verse itself, not only Al-Baqarah 1.
export const QURAN_PROMOTED_AYAH_BY_SURAH = { 2: 255 };
const VERSE_CACHE_LIMIT = 12;

function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function isUnavailable(error) {
  return error?.code === "QURAN_DATA_UNAVAILABLE";
}

function errorState(error) {
  return {
    code: isUnavailable(error) ? "QURAN_UNAVAILABLE" : (error?.code ?? "QURAN_DATA_INVALID")
  };
}

function safeCall(callback, fallback) {
  try {
    const value = callback?.();
    return value === undefined ? fallback : value;
  } catch {
    return fallback;
  }
}

function isSaveDataEnabled() {
  return globalThis.navigator?.connection?.saveData === true;
}

export function resolveQuranRoute(pathname) {
  return parseQuranRoute(pathname);
}

/**
 * Mounts the Quran module inside the existing Maktabah shell. The shell owns
 * navigation, theme, language, and footer; this module only renders /quran/*.
 */
export function mountQuran({
  root,
  pathname = globalThis.location?.pathname ?? "/quran",
  locale = "id",
  data = createQuranDataClient(),
  store = createQuranStore(),
  translate = defaultTranslate,
  formatNumber = defaultFormatNumber,
  document: documentImpl = globalThis.document,
  history: historyImpl = globalThis.history,
  onNavigate,
  onSavedItemsChange = () => {},
  onSavedItemsError = () => {},
  savedItemsStorage
} = {}) {
  if (!root || !documentImpl) {
    throw new TypeError("Shell Al-Qur’an tidak tersedia.");
  }

  let currentPath = pathname;
  let chaptersPromise = null;
  let juzsPromise = null;
  let searchIndexesPromise = null;
  let basmalahPromise = null;
  let currentController = null;
  const getSavedItemsStorage = () =>
    savedItemsStorage ?? globalThis.localStorage;
  const isCatalogItemSaved = (type, id) =>
    isSavedItem(type, id, getSavedItemsStorage());
  const toggleCatalogItemSaved = (item, saved) => {
    try {
      setSavedItem({ ...item, savedAt: Date.now() }, saved, getSavedItemsStorage());
      onSavedItemsChange();
      return true;
    } catch (error) {
      onSavedItemsError(error);
      return false;
    }
  };
  let juzsCache = [];
  const verseCache = new Map();
  // Daily reading progress counts each verse once per session per day. Only the
  // stable verse key is kept in memory; no verse text is stored anywhere.
  const countedVerses = new Set();
  let countedDate = new Date().toISOString().slice(0, 10);
  const catalog = {
    status: "idle",
    chapters: [],
    juzs: [],
    error: null
  };

  const lastReadRecorder = createLastReadRecorder({
    store,
    onError(error) {
      console.warn("Bacaan Al-Qur’an terakhir tidak dapat disimpan.", error);
    }
  });

  const content = createElement(documentImpl, "div", "quran-content");
  root.replaceChildren(content);

  function navigate(url) {
    if (typeof onNavigate === "function") {
      onNavigate(url);
      return;
    }
    if (historyImpl?.pushState) {
      historyImpl.pushState(null, "", url);
    }
    currentPath = url;
    renderRoute();
  }

  function onRootClick(event) {
    if (!event || event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const anchor = event.target?.closest?.("a[href]");
    if (!anchor) return;
    const href = anchor.getAttribute?.("href");
    if (typeof href !== "string" || !href.startsWith("/quran")) return;
    if (anchor.getAttribute?.("target") === "_blank") return;
    if (anchor.hasAttribute?.("download")) return;
    event.preventDefault?.();
    navigate(href);
  }

  function onPopState() {
    const nextPath = `${globalThis.location?.pathname ?? "/quran"}${globalThis.location?.search ?? ""}`;
    if (!nextPath.startsWith("/quran")) return;
    currentPath = nextPath;
    renderRoute();
  }

  function setDocumentMeta(title, description) {
    if (!documentImpl) return;
    if (title) documentImpl.title = title;
    const meta = documentImpl.querySelector?.('meta[name="description"]');
    if (meta && description) meta.setAttribute("content", description);
    let notranslate = documentImpl.querySelector?.('meta[name="google"]');
    if (!notranslate?.getAttribute) {
      notranslate = documentImpl.createElement("meta");
      notranslate.setAttribute("name", "google");
      notranslate.setAttribute("content", "notranslate");
      documentImpl.head?.append?.(notranslate);
    }
  }

  function clearRoot() {
    currentController?.destroy?.();
    currentController = null;
    content.replaceChildren();
  }

  function readBookmarks() {
    return safeCall(() => store.readBookmarks?.(), []);
  }

  function readSettings() {
    return safeCall(() => store.readSettings?.(), {});
  }

  function readNotes() {
    return safeCall(() => store.readNotes?.(), {});
  }

  function readPinned() {
    return safeCall(() => store.readPinned?.(), []);
  }

  function readProgress() {
    return safeCall(() => store.readProgress?.(), { date: "", verses: 0 });
  }

  function readTarget() {
    return safeCall(() => store.readTarget?.(), null);
  }

  function readSearchHistory() {
    return safeCall(() => store.readSearchHistory?.(), []);
  }

  function cachedVersePage(surah, page) {
    const cacheKey = `${surah}:${page}`;
    if (verseCache.has(cacheKey)) return verseCache.get(cacheKey);

    const promise = data.loadVersePage(surah, page)
      .catch((error) => {
        verseCache.delete(cacheKey);
        throw error;
      });
    verseCache.set(cacheKey, promise);
    if (verseCache.size > VERSE_CACHE_LIMIT) {
      const oldest = verseCache.keys().next().value;
      verseCache.delete(oldest);
    }
    return promise;
  }

  function loadCatalog() {
    catalog.status = "loading";
    renderCatalog();
  }

  async function ensureChapters() {
    if (!chaptersPromise) {
      chaptersPromise = data.loadChapters()
        .catch((error) => {
          chaptersPromise = null;
          throw error;
        });
    }
    return chaptersPromise;
  }

  async function ensureJuzs() {
    if (!juzsPromise) {
      juzsPromise = data.loadJuzs()
        .catch((error) => {
          juzsPromise = null;
          throw error;
        });
    }
    return juzsPromise;
  }

  function ensureSearchIndexes() {
    if (!searchIndexesPromise) {
      searchIndexesPromise = Promise.all([
        data.loadSearchIndex("ar"),
        data.loadSearchIndex("id")
      ])
        .then(([ar, id]) => ({ ar, id }))
        .catch((error) => {
          searchIndexesPromise = null;
          throw error;
        });
    }
    return searchIndexesPromise;
  }

  async function loadSearchResults(query) {
    const indexes = await ensureSearchIndexes();
    const matches = [];
    const seen = new Set();
    for (const result of [
      ...searchQuranIndex(indexes.ar, query),
      ...searchQuranIndex(indexes.id, query)
    ]) {
      if (seen.has(result.key)) continue;
      seen.add(result.key);
      matches.push(result);
      if (matches.length === 50) break;
    }

    const pageReferences = new Map();
    for (const match of matches) {
      const page = Math.floor((match.ayah - 1) / VERSE_PAGE_SIZE) + 1;
      pageReferences.set(`${match.surah}:${page}`, { surah: match.surah, page });
    }
    const loadedPages = new Map(await Promise.all(
      [...pageReferences].map(async ([key, reference]) => [
        key,
        await cachedVersePage(reference.surah, reference.page)
      ])
    ));

    return matches.map((match) => {
      const page = Math.floor((match.ayah - 1) / VERSE_PAGE_SIZE) + 1;
      const verse = loadedPages.get(`${match.surah}:${page}`)
        ?.find((entry) => entry.key === match.key);
      if (!verse) throw new Error("Hasil indeks pencarian tidak cocok dengan data ayat.");
      return {
        key: match.key,
        surah: match.surah,
        ayah: match.ayah,
        arabic: verse.arabic,
        translation: verse.translations[0]?.text ?? ""
      };
    });
  }

  async function resolveBasmalah(chapter) {
    if (!shouldShowBasmalah(chapter)) return "";
    if (!basmalahPromise) {
      basmalahPromise = Promise.resolve()
        .then(() => data.loadVersePage(1, 1))
        .then((verses) => {
          const first = verses?.[0];
          return typeof first?.arabic === "string" ? first.arabic : "";
        })
        .catch(() => "");
    }
    return basmalahPromise;
  }

  function renderCatalog({ query = "" } = {}) {
    setDocumentMeta(
      `${translate("quran.title")} — Maktabah Kitab`,
      translate("quran.description")
    );
    clearRoot();
    if (catalog.status === "idle") {
      currentController = mountQuranCatalog({
        root: content,
        chapters: [],
        juzs: [],
        query,
        lastRead: safeCall(() => store.readLastRead?.(), null),
        searchHistory: readSearchHistory(),
        translate,
        formatNumber,
        promotedSurahIds: QURAN_PROMOTED_SURAH_IDS,
        promotedAyahBySurah: QURAN_PROMOTED_AYAH_BY_SURAH,
        isSavedItem: isCatalogItemSaved,
        onToggleSaved: toggleCatalogItemSaved,
        onRetry: loadCatalog,
        onClearLastRead() {
          safeCall(() => store.clearReadingHistory?.(), false);
          renderCatalog({ query });
        }
      });
      loadCatalogData();
      return;
    }

    currentController = mountQuranCatalog({
      root: content,
      chapters: catalog.chapters,
      juzs: catalog.juzs,
      status: catalog.status,
      error: catalog.error,
      query,
      lastRead: safeCall(() => store.readLastRead?.(), null),
      searchHistory: readSearchHistory(),
      translate,
      formatNumber,
      promotedSurahIds: QURAN_PROMOTED_SURAH_IDS,
      promotedAyahBySurah: QURAN_PROMOTED_AYAH_BY_SURAH,
      isSavedItem: isCatalogItemSaved,
      onToggleSaved: toggleCatalogItemSaved,
      onRetry: loadCatalog,
      onClearLastRead() {
        safeCall(() => store.clearReadingHistory?.(), false);
        renderCatalog({ query });
      },
      onClearSearchHistory() {
        safeCall(() => store.clearSearchHistory?.(), false);
        renderCatalog({ query });
      },
      onSearchSubmit(value) {
        submitSearch(value);
      }
    });
  }

  async function loadCatalogData() {
    try {
      const [chapters, juzs] = await Promise.all([ensureChapters(), ensureJuzs()]);
      catalog.chapters = chapters;
      catalog.juzs = juzs;
      juzsCache = juzs;
      catalog.status = "ready";
      catalog.error = null;
    } catch (error) {
      catalog.status = "error";
      catalog.error = errorState(error);
    }
    renderCatalog();
  }

  function submitSearch(value) {
    const query = typeof value === "string" ? value.trim() : "";
    const reference = parseQuranReference(query);
    if (reference?.ayah) {
      safeCall(() => store.addSearchHistory?.(query), false);
      navigate(`/quran/surah/${reference.surah}/${reference.ayah}`);
      return;
    }
    if (reference) {
      navigate(`/quran/surah/${reference.surah}`);
      return;
    }
    if (!query) return;
    safeCall(() => store.addSearchHistory?.(query), false);
    navigate(`/quran/search?q=${encodeURIComponent(query)}`);
  }

  function renderLoading(messageKey = "quran.loading") {
    clearRoot();
    const status = createElement(
      documentImpl,
      "div",
      "quran-status",
      translate(messageKey)
    );
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    content.append(status);
  }

  function renderNotFound() {
    setDocumentMeta(
      `${translate("quran.notFound.title")} — Maktabah Kitab`,
      translate("quran.description")
    );
    clearRoot();
    const container = createElement(documentImpl, "div", "quran-not-found");
    container.append(
      createElement(documentImpl, "h2", "quran-not-found-title", translate("quran.notFound.title")),
      createElement(documentImpl, "p", "quran-not-found-text", translate("quran.notFound.text"))
    );
    const link = createElement(
      documentImpl,
      "a",
      "quran-not-found-link",
      translate("quran.notFound.action")
    );
    link.setAttribute("href", "/quran");
    container.append(link);
    content.append(container);
  }

  function renderUnavailablePage({ title, message, onRetry }) {
    clearRoot();
    const section = createElement(documentImpl, "section", "quran-page quran-page-unavailable");
    section.append(
      createElement(documentImpl, "h1", "quran-page-title", title),
      createElement(documentImpl, "p", "quran-page-status", message)
    );
    if (typeof onRetry === "function") {
      const retry = createElement(
        documentImpl,
        "button",
        "quran-page-retry",
        translate("quran.retry")
      );
      retry.type = "button";
      retry.addEventListener("click", onRetry);
      section.append(retry);
    }
    const back = createElement(
      documentImpl,
      "a",
      "quran-page-back",
      translate("quran.notFound.action")
    );
    back.setAttribute("href", "/quran");
    section.append(back);
    content.append(section);
  }

  function renderBookmarks() {
    setDocumentMeta(
      `${translate("quran.bookmarks.title")} — Maktabah Kitab`,
      translate("quran.bookmarks.description")
    );
    renderLoading();
    const bookmarks = readBookmarks();
    const target = readTarget();
    const progress = readProgress();

    const build = (chapters) => {
      clearRoot();
      currentController = mountQuranBookmarks({
        root: content,
        chapters,
        bookmarks,
        pinnedKeys: readPinned(),
        target,
        progress,
        translate,
        formatNumber,
        onRemove(key) {
          safeCall(() => store.removeBookmark?.(key), false);
        },
        onRename(key, label) {
          safeCall(() => store.renameBookmark?.(key, label), false);
        },
        onSetTarget(value) {
          try {
            store.writeTarget?.(value);
          } catch {
            return;
          }
          renderBookmarks();
        },
        loadSnippet: fetchVerseSnippet
      });
    };

    ensureChapters()
      .then(build)
      .catch(() => build([]));
  }

  async function fetchVerseSnippet(key) {
    const reference = parseQuranReference(String(key).replace(":", ":"));
    if (!reference?.ayah) return "";
    const page = Math.floor((reference.ayah - 1) / VERSE_PAGE_SIZE) + 1;
    const verses = await cachedVersePage(reference.surah, page);
    const verse = verses.find((entry) => entry.key === key);
    return verse?.translations?.[0]?.text ?? "";
  }

  function renderJuzView(route) {
    setDocumentMeta(
      `${translate("quran.juz.title", { number: formatNumber(route.juz) })} — Maktabah Kitab`,
      translate("quran.description")
    );
    renderLoading();
    Promise.all([ensureChapters(), ensureJuzs()])
      .then(([chapters, juzs]) => {
        juzsCache = juzs;
        const juz = juzs.find((entry) =>
          entry?.juz_number === route.juz || entry?.id === route.juz
        ) ?? null;
        clearRoot();
        currentController = mountQuranJuz({
          root: content,
          juz,
          chapters,
          translate,
          formatNumber
        });
      })
      .catch((error) => {
        renderUnavailablePage({
          title: translate("quran.juz.title", { number: formatNumber(route.juz) }),
          message: isUnavailable(error) ? translate("quran.unavailable") : translate("quran.error"),
          onRetry: () => renderJuzView(route)
        });
      });
  }

  function renderSearchView(route) {
    const query = route.query ?? "";
    const reference = parseQuranReference(query);
    if (reference?.ayah) {
      safeCall(() => store.addSearchHistory?.(query), false);
      if (historyImpl?.replaceState) {
        historyImpl.replaceState(null, "", `/quran/surah/${reference.surah}/${reference.ayah}`);
      }
      currentPath = `/quran/surah/${reference.surah}/${reference.ayah}`;
      renderReader(reference);
      return;
    }

    setDocumentMeta(
      `${translate("quran.search.title")} — Maktabah Kitab`,
      translate("quran.search.description")
    );

    const renderedPath = currentPath;
    function renderSearchState(status, results = []) {
      clearRoot();
      currentController = mountQuranSearch({
        root: content,
        query,
        reference,
        status,
        results,
        translate,
        formatNumber,
        onSearchSubmit(value) {
          submitSearch(value);
        },
        onRetry() {
          renderSearchView(route);
        }
      });
    }

    if (!query.trim()) {
      renderSearchState("ready");
      return;
    }
    renderSearchState("loading");
    loadSearchResults(query)
      .then((results) => {
        if (currentPath === renderedPath) renderSearchState("ready", results);
      })
      .catch(() => {
        if (currentPath === renderedPath) renderSearchState("error");
      });
  }

  function renderTafsirView(route) {
    setDocumentMeta(
      `${translate("quran.tafsir.title")} — Maktabah Kitab`,
      translate("quran.tafsir.description")
    );
    clearRoot();
    currentController = mountQuranTafsir({
      root: content,
      data,
      state: route.state,
      translate,
      formatNumber,
      loadPdfReader: async (readerRoot) => {
        const { createPdfReader } = await import("../pdfReader.js");
        return createPdfReader(readerRoot, translate);
      },
      onNavigate: navigate
    });
    return currentController.ready;
  }

  function renderCompareView(route) {
    const referenceA = parseQuranReference(route.a);
    const referenceB = parseQuranReference(route.b);
    if (!referenceA?.ayah || !referenceB?.ayah) {
      renderNotFound();
      return;
    }

    setDocumentMeta(
      `${translate("quran.compare.title")} — Maktabah Kitab`,
      translate("quran.compare.description")
    );
    renderLoading();
    Promise.all([
      ensureChapters().catch(() => []),
      fetchVerseByReference(referenceA).catch(() => null),
      fetchVerseByReference(referenceB).catch(() => null)
    ]).then(([chapters, verseA, verseB]) => {
      clearRoot();
      currentController = mountQuranCompare({
        root: content,
        verses: [verseA, verseB],
        chapters,
        translate,
        formatNumber,
        onRemovePin(key) {
          if (safeCall(() => store.isPinned?.(key), false)) {
            safeCall(() => store.togglePin?.(key), false);
          }
          renderCompareView(route);
        }
      });
    });
  }

  async function fetchVerseByReference(reference) {
    if (!reference?.ayah) return null;
    const page = Math.floor((reference.ayah - 1) / VERSE_PAGE_SIZE) + 1;
    const verses = await cachedVersePage(reference.surah, page);
    return verses.find((verse) => verse.key === `${reference.surah}:${reference.ayah}`) ?? null;
  }

  function renderReaderUnavailable({ surah, ayah = null, error }) {
    setDocumentMeta(
      `${translate("quran.reader.title")} — Maktabah Kitab`,
      translate("quran.description")
    );
    clearRoot();
    const section = createElement(documentImpl, "section", "quran-reader quran-reader-unavailable");
    const header = createElement(documentImpl, "header", "quran-reader-header");
    header.append(createElement(
      documentImpl,
      "h1",
      "quran-reader-title",
      translate("quran.reader.title")
    ));
    const status = createElement(
      documentImpl,
      "p",
      "quran-reader-status",
      isUnavailable(error) ? translate("quran.unavailable") : translate("quran.reader.error")
    );
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const retry = createElement(
      documentImpl,
      "button",
      "quran-reader-retry",
      translate("quran.retry")
    );
    retry.type = "button";
    retry.addEventListener("click", () => renderReader({ surah, ayah }));
    const back = createElement(
      documentImpl,
      "a",
      "quran-reader-back",
      translate("quran.reader.back")
    );
    back.setAttribute("href", "/quran");
    const actions = createElement(documentImpl, "div", "quran-reader-actions");
    actions.append(retry, back);
    section.append(header, status, actions);
    content.append(section);
  }

  async function copyText(text) {
    const clipboard = globalThis.navigator?.clipboard;
    if (!clipboard?.writeText) throw new Error("Clipboard unavailable");
    await clipboard.writeText(text);
  }

  async function renderMushafView(route) {
    setDocumentMeta(
      `${translate("quran.mushaf.title")} — Maktabah Kitab`,
      translate("quran.mushaf.description")
    );
    renderLoading("quran.mushaf.loading");
    try {
      const [chapters, juzs, { mountQuranMushaf }] = await Promise.all([
        ensureChapters(),
        ensureJuzs().catch(() => juzsCache),
        import("./mushafView.js")
      ]);
      const storedPage = safeCall(() => store.readMushafPage?.(), 1);
      const initialPage = Number.isInteger(route.page) ? route.page : storedPage;
      clearRoot();
      currentController = mountQuranMushaf({
        root: content,
        chapters,
        juzs,
        page: initialPage,
        data,
        translate,
        formatNumber,
        onPageChange(page) {
          safeCall(() => store.writeMushafPage?.(page), false);
        },
        onNavigate(url) {
          historyImpl?.pushState?.(null, "", url);
          currentPath = url;
          void renderRoute();
        }
      });
    } catch (error) {
      console.error("Mode mushaf 604 halaman gagal dimuat.", error);
      renderReaderUnavailable({
        surah: 1,
        ayah: 1,
        error: errorState(error)
      });
    }
  }

  async function renderReader({ surah, ayah = null }) {
    renderLoading("quran.reader.loading");
    let chapter;
    let verses = [];
    let reader;

    try {
      const chapters = await ensureChapters();
      chapter = chapters.find((entry) => entry.id === surah);
      if (!chapter) {
        renderNotFound();
        return;
      }

      const juzs = await ensureJuzs().catch(() => juzsCache);
      juzsCache = juzs;

      const total = Number.isInteger(chapter.verses_count)
        ? chapter.verses_count
        : null;
      const maxPage = total === null
        ? MAX_VERSE_PAGES
        : Math.min(Math.ceil(total / VERSE_PAGE_SIZE), MAX_VERSE_PAGES);
      // Deep links (bookmarks, QUR-012) open the page that actually contains the
      // verse instead of silently landing on verse 1 of the surah.
      const startPage = Number.isInteger(ayah)
        ? Math.min(Math.floor((ayah - 1) / VERSE_PAGE_SIZE) + 1, maxPage)
        : 1;
      const basmalah = await resolveBasmalah(chapter);
      verses = limitInitialVerses(await cachedVersePage(surah, startPage));
      let page = startPage;
      let hasMore = page < maxPage;

      setDocumentMeta(
        `${chapter.name_latin ?? translate("quran.reader.title")} — Maktabah Kitab`,
        chapter.name_id || translate("quran.description")
      );

      clearRoot();
      reader = mountQuranReader({
        root: content,
        chapter,
        verses,
        routeAyah: ayah,
        preferences: readSettings(),
        basmalah,
        hasMore,
        juzs,
        bookmarkedKeys: new Set(readBookmarks().map((bookmark) => bookmark.key)),
        pinnedKeys: new Set(readPinned()),
        notes: readNotes(),
        translate,
        formatNumber,
        onRetry: () => renderReader({ surah, ayah }),
        onToggleBookmark(key) {
          if (safeCall(() => store.isBookmarked?.(key), false)) {
            safeCall(() => store.removeBookmark?.(key), false);
          } else {
            safeCall(() => store.addBookmark?.(key), false);
          }
          reader.refresh({
            bookmarkedKeys: new Set(readBookmarks().map((bookmark) => bookmark.key))
          });
        },
        onTogglePin(key) {
          safeCall(() => store.togglePin?.(key), false);
          reader.refresh({ pinnedKeys: new Set(readPinned()) });
        },
        onSaveNote(key, body) {
          store.saveNote?.(key, body);
          reader.refresh({ notes: readNotes() });
        },
        onCopy(verse, kind) {
          const text = formatAyahCopyText(verse, chapter, kind);
          copyText(text)
            .then(() => reader.announce?.(translate("quran.copy.done")))
            .catch(() => reader.announce?.(translate("quran.copy.failed")));
        },
        onShare(verse) {
          shareVerse(verse, chapter)
            .then((result) => {
              if (result === "copied") reader.announce?.(translate("quran.share.copied"));
            })
            .catch(() => reader.announce?.(translate("quran.copy.failed")));
        },
        onSettingsChange(updatedPrefs) {
          safeCall(() => store.writeSettings?.(updatedPrefs), false);
        },
        onVisibleVerse(position) {
          lastReadRecorder.record(position);
          if (!Number.isInteger(position?.surah) || !Number.isInteger(position?.ayah)) return;
          const today = new Date().toISOString().slice(0, 10);
          if (countedDate !== today) {
            countedDate = today;
            countedVerses.clear();
          }
          const key = `${position.surah}:${position.ayah}`;
          if (countedVerses.has(key)) return;
          countedVerses.add(key);
          safeCall(() => store.addProgress?.(1), false);
        },
        onLoadMore() {
          return loadMoreVerses(true);
        }
      });
      currentController = reader;

      async function loadMoreVerses(reportError) {
        if (!hasMore) return [];
        const nextPage = page + 1;
        try {
          const nextVerses = await cachedVersePage(surah, nextPage);
          page = nextPage;
          verses = mergeVersePages(verses, nextVerses);
          hasMore = page < maxPage;
          reader.appendVerses(nextVerses, hasMore);
          maybePrefetchNextSurah();
          return nextVerses;
        } catch (error) {
          if (reportError) {
            reader.refresh({ status: "error", error: errorState(error) });
          }
          throw error;
        }
      }

      function maybePrefetchNextSurah() {
        if (isSaveDataEnabled()) return;
        const nextSurahId = surah < 114 ? surah + 1 : null;
        if (!nextSurahId) return;
        const nearEnd = !hasMore || page >= maxPage;
        if (!nearEnd) return;
        cachedVersePage(nextSurahId, 1).catch(() => {});
      }

      if (ayah) {
        lastReadRecorder.record({ surah, ayah });
      }

      maybePrefetchNextSurah();
    } catch (error) {
      if (!chapter) {
        renderReaderUnavailable({ surah, ayah, error });
        return;
      }
      clearRoot();
      currentController = mountQuranReader({
        root: content,
        chapter,
        verses,
        status: "error",
        error: errorState(error),
        routeAyah: ayah,
        preferences: readSettings(),
        basmalah: "",
        hasMore: false,
        translate,
        formatNumber,
        onRetry: () => renderReader({ surah, ayah })
      });
    }
  }

  async function shareVerse(verse, chapter) {
    const reference = formatAyahCopyText(verse, chapter, "translation");
    const origin = globalThis.location?.origin ?? "";
    const url = `${origin}/quran/surah/${verse.chapterId}/${verse.ayah}`;
    const navigatorImpl = globalThis.navigator;
    if (typeof navigatorImpl?.share === "function") {
      try {
        await navigatorImpl.share({
          title: `${chapter?.name_latin ?? ""} ${verse.key}`.trim(),
          text: reference,
          url
        });
        return "shared";
      } catch (error) {
        if (error?.name === "AbortError") return "cancelled";
        throw error;
      }
    }
    await copyText(url);
    return "copied";
  }

  async function renderRoute() {
    const route = parseQuranRoute(currentPath);
    if (route.type === "redirect") {
      historyImpl?.replaceState?.(null, "", route.url);
      currentPath = route.url;
      await renderRoute();
      return;
    }
    if (route.type === "catalog") {
      renderCatalog();
      return;
    }
    if (route.type === "bookmarks") {
      renderBookmarks();
      return;
    }
    if (route.type === "search") {
      renderSearchView(route);
      return;
    }
    if (route.type === "tafsir") {
      await renderTafsirView(route);
      return;
    }
    if (route.type === "mushaf") {
      await renderMushafView(route);
      return;
    }
    if (route.type === "compare") {
      renderCompareView(route);
      return;
    }
    if (route.type === "juz") {
      renderJuzView(route);
      return;
    }
    if (route.type === "reader") {
      await renderReader(route);
      return;
    }
    renderNotFound();
  }

  const flushLastRead = () => {
    lastReadRecorder.flush();
  };

  root.addEventListener?.("click", onRootClick);
  globalThis.addEventListener?.("popstate", onPopState);
  globalThis.addEventListener?.("pagehide", flushLastRead);
  globalThis.addEventListener?.("beforeunload", flushLastRead);

  const mountPromise = renderRoute();

  return {
    ready: mountPromise,
    navigate,
    refresh() {
      return renderRoute();
    },
    destroy() {
      lastReadRecorder.flush();
      currentController?.destroy?.();
      root.removeEventListener?.("click", onRootClick);
      globalThis.removeEventListener?.("popstate", onPopState);
      globalThis.removeEventListener?.("pagehide", flushLastRead);
      globalThis.removeEventListener?.("beforeunload", flushLastRead);
      currentController = null;
    },
    get state() {
      return { pathname: currentPath, catalog, locale };
    }
  };
}
