import {
  getQuranCatalogStatus,
  selectQuranCatalog
} from "./catalog.js";

const CATALOG_TABS = ["surah", "juz", "revelation"];
const REVELATION_PLACES = ["all", "makkah", "madinah"];
const DEFAULT_PROMOTED_SURAH_IDS = [2, 36, 67, 55, 56, 18, 73];

export function getQuranSavedItemIdentity(tab, item) {
  const isJuz = tab === "juz";
  if (!isJuz && tab !== "surah" && tab !== "revelation") return null;
  const number = isJuz ? item?.juz_number ?? item?.id : item?.id;
  const maximum = isJuz ? 30 : 114;
  if (!Number.isInteger(number) || number < 1 || number > maximum) return null;
  return {
    type: isJuz ? "quran-juz" : "quran-surah",
    id: String(number)
  };
}

function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node, text) {
  node.textContent = text;
  return node;
}

function appendText(container, tag, className, text) {
  if (text === undefined || text === null || text === "") return null;
  const node = createElement(container.ownerDocument, tag, className, String(text));
  container.append(node);
  return node;
}

function normalizeState(state = {}) {
  return {
    tab: CATALOG_TABS.includes(state.tab) ? state.tab : "surah",
    query: typeof state.query === "string" ? state.query : "",
    revelationPlace: REVELATION_PLACES.includes(state.revelationPlace)
      ? state.revelationPlace
      : "all",
    sortDirection: state.sortDirection === "desc" ? "desc" : "asc"
  };
}

function formatVerseRange(verseMapping) {
  if (!verseMapping || typeof verseMapping !== "object") return "";
  return Object.entries(verseMapping)
    .map(([surah, range]) => `${surah}:${range}`)
    .join(" · ");
}

function makeCatalogItem(document, item, state, {
  translate,
  formatNumber,
  onNavigate,
  promoted = false,
  targetAyah = null,
  isSavedItem = () => false,
  onToggleSaved = () => false
}) {
  const isJuz = state.tab === "juz";
  const surahId = isJuz ? null : item?.id;
  const number = isJuz ? item?.juz_number : item?.id;
  const latin = item?.name_latin ?? item?.name_arabic ?? "";
  const element = createElement(document, "li", "quran-catalog-item");
  if (surahId !== null) element.setAttribute("data-surah-id", String(surahId));

  const cover = createElement(document, "div", "quran-catalog-cover");
  const palette = Number.isFinite(number) ? ((number - 1) % 5) + 1 : 1;
  cover.setAttribute("data-palette", String(palette));
  const coverNumber = appendText(
    cover,
    "span",
    "quran-catalog-cover-number",
    Number.isFinite(number) ? String(formatNumber(number)).padStart(2, "0") : ""
  );
  if (coverNumber) coverNumber.setAttribute("aria-hidden", "true");
  if (item?.name_arabic) {
    const coverArabic = appendText(
      cover,
      "span",
      "quran-catalog-cover-arabic",
      item.name_arabic
    );
    coverArabic.setAttribute("dir", "rtl");
    coverArabic.setAttribute("lang", "ar");
  }
  element.append(cover);

  const body = createElement(document, "div", "quran-catalog-item-body");
  if (promoted) {
    appendText(body, "span", "quran-catalog-promoted-label", translate("quran.promoted"));
  }
  const title = createElement(
    document,
    "h3",
    "quran-catalog-item-title",
    isJuz
      ? translate("quran.juz", { number: formatNumber(number) })
      : String(latin)
  );
  body.append(title);
  appendText(body, "span", "quran-catalog-meaning", item?.name_id);
  appendText(
    body,
    "span",
    "quran-catalog-verses",
    Number.isFinite(item?.verses_count)
      ? translate("quran.verses", { count: formatNumber(item.verses_count) })
      : null
  );
  appendText(
    body,
    "span",
    "quran-catalog-place",
    state.tab !== "juz" && item?.revelation_place
      ? translate(`quran.place.${item.revelation_place}`)
      : null
  );
  appendText(
    body,
    "span",
    "quran-catalog-order",
    state.tab !== "juz" && Number.isFinite(item?.revelation_order)
      ? translate("quran.revelationOrder", {
        order: formatNumber(item.revelation_order)
      })
      : null
  );
  appendText(
    body,
    "span",
    "quran-catalog-juz-range",
    isJuz ? formatVerseRange(item?.verse_mapping) : null
  );
  appendText(
    body,
    "span",
    "quran-catalog-ayah",
    !isJuz && Number.isInteger(targetAyah)
      ? `${formatNumber(surahId)}:${formatNumber(targetAyah)}`
      : null
  );
  element.append(body);

  const actions = createElement(document, "div", "quran-catalog-actions");

  // Surah entries open the reader; juz entries open the provider-backed juz
  // overview (Fase 3). Both routes exist, so the links are honest.
  if (Number.isFinite(number)) {
    const target = isJuz
      ? `/quran/juz/${number}`
      : Number.isInteger(targetAyah)
        ? `/quran/surah/${surahId}/${targetAyah}`
        : `/quran/surah/${surahId}`;
    const label = isJuz ? translate("quran.openJuz") : translate("quran.openSurah");
    const link = createElement(document, "a", "quran-catalog-open", label);
    link.setAttribute("href", target);
    link.setAttribute("aria-label", `${label}: ${latin}`);
    if (typeof onNavigate === "function") {
      link.addEventListener("click", (event) => {
        // Let the browser follow the real link; notify only when the caller opts in.
        if (event?.preventDefault) {
          event.preventDefault();
          onNavigate(target);
        }
      });
    }
    actions.append(link);
  }

  const savedIdentity = getQuranSavedItemIdentity(state.tab, item);
  if (savedIdentity) {
    let saved = isSavedItem(savedIdentity.type, savedIdentity.id);
    const saveButton = createElement(
      document,
      "button",
      "quran-catalog-save",
      translate(saved ? "quran.saved.remove" : "quran.saved.save")
    );
    saveButton.type = "button";
    saveButton.setAttribute("aria-pressed", String(saved));
    saveButton.setAttribute(
      "aria-label",
      `${translate(saved ? "quran.saved.remove" : "quran.saved.save")}: ${latin}`
    );
    saveButton.addEventListener("click", () => {
      if (onToggleSaved(savedIdentity, !saved) === false) return;
      saved = !saved;
      saveButton.textContent = translate(
        saved ? "quran.saved.remove" : "quran.saved.save"
      );
      saveButton.setAttribute("aria-pressed", String(saved));
      saveButton.setAttribute(
        "aria-label",
        `${translate(saved ? "quran.saved.remove" : "quran.saved.save")}: ${latin}`
      );
    });
    actions.append(saveButton);
  }

  element.append(actions);
  return element;
}

function makeTabButton(document, tab, state, { translate, onChange }) {
  const button = createElement(
    document,
    "button",
    "quran-catalog-tab",
    translate(`quran.tab.${tab}`)
  );
  button.type = "button";
  button.dataset.tab = tab;
  button.setAttribute("aria-pressed", String(state.tab === tab));
  button.addEventListener("click", () => {
    state.tab = tab;
    onChange({ ...state });
  });
  return button;
}

function makePlaceButton(document, place, state, { translate, onChange }) {
  const button = createElement(
    document,
    "button",
    "quran-catalog-place-filter",
    translate(`quran.place.${place}`)
  );
  button.type = "button";
  button.dataset.place = place;
  button.setAttribute("aria-pressed", String(state.revelationPlace === place));
  button.addEventListener("click", () => {
    state.revelationPlace = place;
    onChange({ ...state });
  });
  return button;
}

/**
 * Mounts the metadata-only Quran catalog. All names, counts, and places come
 * from the provider payload; absent fields are simply not rendered.
 */
/**
 * The owner already added a mushaf PDF to the kitab catalog
 * (`kumpulanKitap.json`, id `local-07a7c89aba905340bfbb`). It is linked as the
 * original file: no Quran text is extracted from it, because its embedded text
 * layer is not Unicode and the edition is a copyrighted Diyanet printing.
 */
export const QURAN_MUSHAF_PDF_URL =
  "https://maktabah-kitab-media-third.maktabahkitab.workers.dev/kumpulan-kitab/07a7c89aba905340bfbb.pdf";

export function mountQuranCatalog({
  root,
  chapters = [],
  juzs = [],
  status = "ready",
  error = null,
  tab = "surah",
  query = "",
  revelationPlace = "all",
  sortDirection = "asc",
  promotedSurahIds = DEFAULT_PROMOTED_SURAH_IDS,
  promotedAyahBySurah = {},
  lastRead = null,
  searchHistory = [],
  locale = "id",
  translate = (key) => key,
  formatNumber = (value) => String(value),
  onRetry = () => {},
  onChange = () => {},
  onSearchSubmit,
  onClearSearchHistory,
  onNavigate,
  isSavedItem = () => false,
  onToggleSaved = () => false
} = {}) {
  if (!root?.ownerDocument) {
    throw new TypeError("Elemen katalog Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const state = normalizeState({ tab, query, revelationPlace, sortDirection });
  const data = {
    chapters: Array.isArray(chapters) ? chapters : [],
    juzs: Array.isArray(juzs) ? juzs : [],
    status,
    error
  };
  let history = Array.isArray(searchHistory) ? searchHistory.slice() : [];

  const section = createElement(document, "section", "quran-catalog");
  const header = createElement(document, "header", "quran-catalog-header");
  const title = createElement(document, "h1", "quran-catalog-title", translate("quran.title"));
  const description = createElement(
    document,
    "p",
    "quran-catalog-description",
    translate("quran.description")
  );
  header.append(title, description);
  const bookmarksLink = createElement(
    document,
    "a",
    "quran-catalog-bookmarks-link",
    translate("quran.bookmarks.title")
  );
  bookmarksLink.setAttribute("href", "/quran/bookmarks");

  const tafsirLink = createElement(
    document,
    "a",
    "quran-catalog-tafsir-link",
    translate("quran.tafsir.open")
  );
  tafsirLink.setAttribute("href", "/quran/tafsir");

  const mushafLink = createElement(
    document,
    "a",
    "quran-catalog-mushaf-link",
    translate("quran.mushaf.open")
  );
  mushafLink.setAttribute("href", QURAN_MUSHAF_PDF_URL);
  mushafLink.setAttribute("target", "_blank");
  mushafLink.setAttribute("rel", "noopener noreferrer");
  const headerActions = createElement(document, "nav", "quran-catalog-header-actions");
  headerActions.setAttribute("aria-label", translate("quran.title"));
  headerActions.append(bookmarksLink, tafsirLink, mushafLink);
  header.append(headerActions);

  const continueHost = createElement(document, "div", "quran-continue-host");

  const controls = createElement(document, "div", "quran-catalog-controls");
  const searchForm = createElement(document, "form", "quran-catalog-search-form");
  searchForm.setAttribute("role", "search");
  const searchLabel = createElement(
    document,
    "label",
    "quran-catalog-search-label",
    translate("quran.search.label")
  );
  const searchInput = createElement(document, "input", "quran-catalog-search");
  searchInput.type = "search";
  searchInput.value = state.query;
  searchInput.setAttribute("name", "q");
  searchInput.setAttribute("placeholder", translate("quran.search.placeholder"));
  searchInput.setAttribute("autocomplete", "off");
  searchLabel.append(searchInput);
  const searchSubmit = createElement(
    document,
    "button",
    "quran-catalog-search-submit",
    translate("quran.search.submit")
  );
  searchSubmit.type = "submit";
  searchForm.append(searchLabel, searchSubmit);
  searchForm.addEventListener("submit", (event) => {
    event?.preventDefault?.();
    if (typeof onSearchSubmit === "function") onSearchSubmit(state.query);
  });

  const tabGroup = createElement(document, "div", "quran-catalog-tabs");
  tabGroup.setAttribute("role", "group");
  tabGroup.setAttribute("aria-label", translate("quran.tab.surah"));
  const tabButtons = CATALOG_TABS.map((id) => {
    const button = makeTabButton(document, id, state, {
      translate,
      onChange(nextState) {
        state.tab = nextState.tab;
        updatePressed();
        renderResults();
        onChange({ ...state });
      }
    });
    tabGroup.append(button);
    return button;
  });

  const placeGroup = createElement(document, "div", "quran-catalog-places");
  placeGroup.setAttribute("role", "group");
  placeGroup.setAttribute("aria-label", translate("quran.place.label"));
  const placeButtons = REVELATION_PLACES.map((place) => {
    const button = makePlaceButton(document, place, state, {
      translate,
      onChange(nextState) {
        state.revelationPlace = nextState.revelationPlace;
        updatePressed();
        renderResults();
        onChange({ ...state });
      }
    });
    placeGroup.append(button);
    return button;
  });

  const sortButton = createElement(
    document,
    "button",
    "quran-catalog-sort",
    translate(`quran.sort.${state.sortDirection === "asc" ? "ascending" : "descending"}`)
  );
  sortButton.type = "button";
  sortButton.addEventListener("click", () => {
    state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    sortButton.textContent = translate(
      `quran.sort.${state.sortDirection === "asc" ? "ascending" : "descending"}`
    );
    sortButton.setAttribute("aria-pressed", String(state.sortDirection === "desc"));
    renderResults();
    onChange({ ...state });
  });

  controls.append(searchForm, tabGroup, placeGroup, sortButton);

  const historyHost = createElement(document, "div", "quran-catalog-history");
  historyHost.hidden = true;

  const results = createElement(document, "div", "quran-catalog-results");
  results.setAttribute("aria-live", "polite");
  section.append(header, continueHost, controls, historyHost, results);
  root.replaceChildren(section);

  function renderContinueCard() {
    continueHost.replaceChildren();
    if (data.status !== "ready") return;

    const card = createElement(document, "section", "quran-continue");
    const copy = createElement(document, "div", "quran-continue-copy");
    const validLastRead = Number.isInteger(lastRead?.surah) &&
      Number.isInteger(lastRead?.ayah) &&
      lastRead.surah >= 1 && lastRead.surah <= 114;
    const chapter = validLastRead
      ? data.chapters.find((entry) => entry.id === lastRead.surah)
      : null;

    if (validLastRead) {
      copy.append(createElement(
        document,
        "h2",
        "quran-continue-title",
        translate("quran.continue.title")
      ));
      copy.append(createElement(
        document,
        "p",
        "quran-continue-detail",
        chapter
          ? `${chapter.name_latin ?? chapter.name_arabic ?? lastRead.surah} · ${formatNumber(lastRead.surah)}:${formatNumber(lastRead.ayah)}`
          : translate("quran.continue.reference", {
            surah: formatNumber(lastRead.surah),
            ayah: formatNumber(lastRead.ayah)
          })
      ));
      const link = createElement(
        document,
        "a",
        "quran-continue-link",
        translate("quran.continue.action")
      );
      link.setAttribute(
        "href",
        `/quran/surah/${lastRead.surah}/${lastRead.ayah}`
      );
      card.append(copy, link);
      continueHost.append(card);
      return;
    }

    copy.append(createElement(
      document,
      "h2",
      "quran-continue-title",
      translate("quran.continue.startTitle")
    ));
    copy.append(createElement(
      document,
      "p",
      "quran-continue-detail",
      translate("quran.continue.startDetail")
    ));
    const link = createElement(
      document,
      "a",
      "quran-continue-link",
      translate("quran.continue.startAction")
    );
    link.setAttribute("href", "/quran/surah/1");
    card.append(copy, link);
    continueHost.append(card);
  }

  function renderHistory() {
    historyHost.replaceChildren();
    const entries = history.filter((entry) =>
      entry && typeof entry.q === "string" && entry.q.trim()
    );
    if (!entries.length) {
      historyHost.hidden = true;
      return;
    }
    historyHost.hidden = false;
    historyHost.append(
      createElement(document, "h2", "quran-catalog-subtitle", translate("quran.history.searchTitle"))
    );
    const chips = createElement(document, "div", "quran-history-chips");
    for (const entry of entries) {
      const chip = createElement(document, "button", "quran-history-chip", entry.q);
      chip.type = "button";
      chip.addEventListener("click", () => {
        if (typeof onSearchSubmit === "function") onSearchSubmit(entry.q);
      });
      chips.append(chip);
    }
    historyHost.append(chips);
    if (typeof onClearSearchHistory === "function") {
      const clear = createElement(
        document,
        "button",
        "quran-history-clear",
        translate("quran.history.clear")
      );
      clear.type = "button";
      clear.addEventListener("click", () => {
        history = [];
        renderHistory();
        onClearSearchHistory();
      });
      historyHost.append(clear);
    }
  }

  function updatePressed() {
    for (const button of tabButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.tab === state.tab));
    }
    for (const button of placeButtons) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.place === state.revelationPlace)
      );
    }
  }

  function renderMessage(kind, message, withRetry = false) {
    results.replaceChildren();
    const box = createElement(document, "div", "quran-catalog-status");
    const text = createElement(document, "p", "quran-catalog-message", message);
    box.append(text);
    if (withRetry) {
      const retry = createElement(
        document,
        "button",
        "quran-catalog-retry",
        translate("quran.retry")
      );
      retry.type = "button";
      retry.addEventListener("click", () => onRetry());
      box.append(retry);
    }
    results.append(box);
    results.setAttribute("aria-busy", String(kind === "loading"));
  }

  function renderResults() {
    const selection = selectQuranCatalog({
      chapters: data.chapters,
      juzs: data.juzs,
      tab: state.tab,
      query: state.query,
      revelationPlace: state.revelationPlace,
      sortDirection: state.sortDirection,
      promotedSurahIds,
      locale
    });
    const status = getQuranCatalogStatus({
      status: data.status,
      error: data.error,
      items: selection.items
    });

    if (status === "loading") {
      renderMessage("loading", translate("quran.loading"));
      return;
    }
    if (status === "unavailable") {
      renderMessage("unavailable", translate("quran.unavailable"), true);
      return;
    }
    if (status === "error") {
      renderMessage("error", translate("quran.error"), true);
      return;
    }
    if (status === "empty") {
      renderMessage("empty", translate("quran.empty"));
      return;
    }
    if (!selection.items.length) {
      renderMessage("empty", translate("quran.noResults"));
      return;
    }

    results.replaceChildren();
    results.setAttribute("aria-busy", "false");

    if (selection.promotedItems.length) {
      const promotedSection = createElement(document, "section", "quran-catalog-promoted");
      promotedSection.append(
        createElement(document, "h2", "quran-catalog-subtitle", translate("quran.promoted"))
      );
      const promotedList = createElement(document, "ul", "quran-catalog-list");
      for (const chapter of selection.promotedItems) {
        promotedList.append(makeCatalogItem(document, chapter, state, {
          translate,
          formatNumber,
          onNavigate,
          promoted: true,
          targetAyah: Number.isInteger(promotedAyahBySurah?.[chapter?.id])
            ? promotedAyahBySurah[chapter.id]
            : null,
          isSavedItem,
          onToggleSaved
        }));
      }
      promotedSection.append(promotedList);
      results.append(promotedSection);
    }

    const list = createElement(document, "ul", "quran-catalog-list");
    for (const item of selection.items) {
      list.append(makeCatalogItem(document, item, state, {
        translate,
        formatNumber,
        onNavigate,
        isSavedItem,
        onToggleSaved
      }));
    }
    results.append(list);
  }

  function refresh(next = {}) {
    if (Array.isArray(next.chapters)) data.chapters = next.chapters;
    if (Array.isArray(next.juzs)) data.juzs = next.juzs;
    if (next.status !== undefined) data.status = next.status;
    if (next.error !== undefined) data.error = next.error;
    if (next.lastRead !== undefined) lastRead = next.lastRead;
    if (Array.isArray(next.searchHistory)) history = next.searchHistory.slice();
    if (next.tab !== undefined && CATALOG_TABS.includes(next.tab)) state.tab = next.tab;
    if (typeof next.query === "string") {
      state.query = next.query;
      searchInput.value = next.query;
    }
    if (next.revelationPlace !== undefined &&
        REVELATION_PLACES.includes(next.revelationPlace)) {
      state.revelationPlace = next.revelationPlace;
    }
    if (next.sortDirection !== undefined) {
      state.sortDirection = next.sortDirection === "desc" ? "desc" : "asc";
      sortButton.textContent = translate(
        `quran.sort.${state.sortDirection === "asc" ? "ascending" : "descending"}`
      );
    }
    updatePressed();
    renderContinueCard();
    renderHistory();
    renderResults();
  }

  searchInput.addEventListener("input", (event) => {
    state.query = event?.target?.value ?? "";
    renderResults();
    onChange({ ...state });
  });

  updatePressed();
  renderContinueCard();
  renderHistory();
  renderResults();

  return {
    element: section,
    refresh,
    state
  };
}
