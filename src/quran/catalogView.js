import {
  getQuranCatalogStatus,
  selectQuranCatalog
} from "./catalog.js";
import { createCatalogHeroArt } from "../catalogArtwork.js";
import { getMushafJuzPage, getMushafSurahPage } from "./mushafPage.js";

const CATALOG_TABS = ["surah", "juz", "revelation"];
const REVELATION_PLACES = ["all", "makkah", "madinah"];
const DEFAULT_PROMOTED_SURAH_IDS = [2, 36, 67, 55, 56, 18, 73];

// Small inline icons keep the controls scannable without an icon font or a
// network request. They are decorative: every control keeps its text label.
const ICONS = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m16 16 4.5 4.5"></path></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"></path></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z"></path><path d="M4 5.5V21"></path></svg>',
  mushaf: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5c-2-1.4-4.6-2-8-2v14c3.4 0 6 .6 8 2 2-1.4 4.6-2 8-2V3c-3.4 0-6 .6-8 2Z"></path><path d="M12 5v14"></path></svg>',
  sort: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3"></path></svg>',
  arrowUp: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5m0 0-6 6m6-6 6 6"></path></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14m0 0-6-6m6 6-6 6"></path></svg>'
};

function appendIcon(document, container, markup, className = "quran-icon") {
  const icon = createElement(document, "span", className);
  icon.setAttribute("aria-hidden", "true");
  if (typeof markup === "string") icon.innerHTML = markup;
  container.append(icon);
  return icon;
}

function activateTabButton(button, buttons, onChange) {
  const index = buttons.indexOf(button);
  if (index < 0) return;
  buttons.forEach((candidate, position) => {
    candidate.tabIndex = position === index ? 0 : -1;
  });
  button.focus?.();
  onChange?.(button);
}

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
    sortDirection: state.sortDirection === "desc" ? "desc" : "asc",
    savedOnly: state.savedOnly === true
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

  // Surah and Juz entries open the scanned Mushaf as the primary reading mode.
  // The verse-and-translation reader remains available from the Mushaf toolbar.
  if (Number.isFinite(number)) {
    const target = isJuz
      ? `/quran/mushaf?page=${getMushafJuzPage(number)}&mode=mushaf`
      : `/quran/mushaf?page=${getMushafSurahPage([], surahId)}&mode=mushaf`;
    const label = isJuz ? translate("quran.openJuz") : translate("quran.openSurah");
    const link = createElement(document, "a", "quran-catalog-open quran-btn quran-btn-primary quran-btn-sm", label);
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
      "quran-catalog-save quran-btn quran-btn-secondary quran-btn-sm",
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
  button.tabIndex = state.tab === tab ? 0 : -1;
  button.addEventListener("click", () => {
    state.tab = tab;
    onChange({ ...state });
  });
  return button;
}

// Arrow keys move through a segmented group and select the next option, the
// pattern screen-reader users expect from a radio-style control.
function bindSegmentKeyboard(group, buttons) {
  group.addEventListener?.("keydown", (event) => {
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const step = event.key === "ArrowRight" || event.key === "ArrowDown"
      ? 1
      : event.key === "ArrowLeft" || event.key === "ArrowUp"
        ? -1
        : 0;
    if (!step) return;
    event.preventDefault?.();
    const next = buttons[(index + step + buttons.length) % buttons.length];
    next.focus?.();
    next.click?.();
  });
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
  button.tabIndex = state.revelationPlace === place ? 0 : -1;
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
  onClearLastRead = () => {},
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
  const eyebrow = createElement(
    document,
    "span",
    "quran-catalog-eyebrow",
    translate("quran.catalog.eyebrow")
  );
  const title = createElement(document, "h1", "quran-catalog-title", translate("quran.title"));
  const description = createElement(
    document,
    "p",
    "quran-catalog-description",
    translate("quran.description")
  );
  header.append(eyebrow, title, description);
  header.append(createCatalogHeroArt(document, "quran"));
  const tafsirLink = createElement(
    document,
    "a",
    "quran-catalog-tafsir-link quran-btn quran-btn-primary quran-btn-sm"
  );
  tafsirLink.setAttribute("href", "/quran/tafsir");
  const mushafLink = createElement(
    document,
    "a",
    "quran-catalog-mushaf-mode quran-btn quran-btn-primary quran-btn-sm"
  );
  mushafLink.setAttribute("href", "/quran/mushaf");
  for (const [link, markup, key] of [
    [tafsirLink, ICONS.book, "quran.tafsir.open"],
    [mushafLink, ICONS.mushaf, "quran.mushaf.openPage"]
  ]) {
    appendIcon(document, link, markup);
    appendText(link, "span", "quran-btn-label", translate(key));
  }
  const headerActions = createElement(document, "nav", "quran-catalog-header-actions");
  headerActions.setAttribute("aria-label", translate("quran.title"));
  headerActions.append(mushafLink, tafsirLink);
  header.append(headerActions);

  const continueHost = createElement(document, "div", "quran-continue-host");

  const catalogHeading = createElement(document, "div", "quran-catalog-section-heading");
  const catalogHeadingCopy = createElement(document, "div", "quran-catalog-section-copy");
  catalogHeadingCopy.append(
    createElement(document, "span", "quran-catalog-section-eyebrow", translate("quran.catalog.sectionEyebrow")),
    createElement(document, "h2", "quran-catalog-section-title", translate("quran.catalog.sectionTitle"))
  );
  const exploreHeading = createElement(document, "div", "quran-catalog-explore-heading");
  exploreHeading.append(
    createElement(document, "h3", "quran-catalog-explore-title", translate("quran.catalog.explore"))
  );
  const resetButton = createElement(
    document,
    "button",
    "quran-catalog-reset quran-btn quran-btn-secondary quran-btn-sm",
    translate("quran.filter.reset")
  );
  resetButton.type = "button";
  resetButton.addEventListener("click", () => {
    state.tab = "surah";
    state.query = "";
    state.revelationPlace = "all";
    state.sortDirection = "asc";
    state.savedOnly = false;
    searchInput.value = "";
    searchClear.hidden = true;
    sortLabel.textContent = translate("quran.sort.ascending");
    updatePressed();
    renderResults();
    onChange({ ...state });
  });
  exploreHeading.append(resetButton);
  catalogHeading.append(catalogHeadingCopy, exploreHeading);

  const controls = createElement(document, "div", "quran-catalog-controls");
  const searchForm = createElement(document, "form", "quran-catalog-search-form quran-searchbar");
  searchForm.setAttribute("role", "search");
  const searchLabel = createElement(
    document,
    "label",
    "quran-catalog-search-label quran-searchbar-field"
  );
  searchLabel.setAttribute("for", "quran-search-input");
  appendText(searchLabel, "span", "visually-hidden", translate("quran.search.label"));
  const searchInput = createElement(document, "input", "quran-catalog-search");
  searchInput.type = "search";
  searchInput.id = "quran-search-input";
  searchInput.value = state.query;
  searchInput.setAttribute("name", "q");
  searchInput.setAttribute("aria-label", translate("quran.search.label"));
  searchInput.setAttribute("placeholder", translate("quran.search.placeholder"));
  searchInput.setAttribute("autocomplete", "off");
  const searchIcon = appendIcon(document, searchLabel, ICONS.search, "quran-icon quran-searchbar-icon");
  searchIcon.setAttribute("aria-hidden", "true");
  searchLabel.append(searchInput);
  const searchShortcut = createElement(document, "kbd", "quran-searchbar-shortcut", "Ctrl K");
  searchShortcut.setAttribute("aria-hidden", "true");
  searchLabel.append(searchShortcut);
  const searchClear = createElement(document, "button", "quran-searchbar-clear");
  searchClear.type = "button";
  searchClear.setAttribute("aria-label", translate("quran.search.clear"));
  searchClear.setAttribute("title", translate("quran.search.clear"));
  searchClear.hidden = state.query.length === 0;
  searchClear.innerHTML = ICONS.close;
  searchClear.addEventListener("click", () => {
    state.query = "";
    searchInput.value = "";
    searchClear.hidden = true;
    searchInput.focus?.();
    renderResults();
    onChange({ ...state });
  });
  searchLabel.append(searchClear);
  const searchSubmit = createElement(
    document,
    "button",
    "quran-catalog-search-submit quran-btn quran-btn-primary"
  );
  searchSubmit.type = "submit";
  searchSubmit.setAttribute("aria-label", translate("quran.search.submit"));
  searchSubmit.setAttribute("title", translate("quran.search.submit"));
  appendIcon(document, searchSubmit, ICONS.search);
  appendText(searchSubmit, "span", "quran-btn-label", translate("quran.search.submit"));
  searchForm.append(searchLabel, searchSubmit);
  searchForm.addEventListener("submit", (event) => {
    event?.preventDefault?.();
    if (typeof onSearchSubmit === "function") onSearchSubmit(state.query);
  });

  const tabGroup = createElement(document, "div", "quran-catalog-tabs quran-segmented");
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
  bindSegmentKeyboard(tabGroup, tabButtons);

  const placeGroup = createElement(document, "div", "quran-catalog-places quran-filter-chips");
  placeGroup.setAttribute("role", "group");
  placeGroup.setAttribute("aria-label", translate("quran.place.label"));
  const placeCounts = new Map();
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
    const count = createElement(document, "span", "quran-filter-count");
    button.append(count);
    placeCounts.set(place, count);
    placeGroup.append(button);
    return button;
  });
  bindSegmentKeyboard(placeGroup, placeButtons);

  const sortButton = createElement(document, "button", "quran-catalog-sort quran-btn quran-btn-ghost quran-btn-sm");
  sortButton.type = "button";
  appendIcon(document, sortButton, ICONS.sort);
  const sortLabel = appendText(
    sortButton,
    "span",
    "quran-catalog-sort-label",
    translate(`quran.sort.${state.sortDirection === "asc" ? "ascending" : "descending"}`)
  );
  sortButton.addEventListener("click", () => {
    state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    sortLabel.textContent = translate(
      `quran.sort.${state.sortDirection === "asc" ? "ascending" : "descending"}`
    );
    sortButton.setAttribute("aria-pressed", String(state.sortDirection === "desc"));
    renderResults();
    onChange({ ...state });
  });

  const savedToggle = createElement(
    document,
    "button",
    "quran-catalog-saved-toggle quran-catalog-place-filter quran-btn quran-btn-secondary quran-btn-sm",
    translate("saved.filter")
  );
  savedToggle.type = "button";
  savedToggle.addEventListener("click", () => {
    state.savedOnly = !state.savedOnly;
    updatePressed();
    renderResults();
    onChange({ ...state });
  });

  const filterRow = createElement(document, "div", "quran-catalog-filter-row");
  filterRow.append(tabGroup, placeGroup, savedToggle, sortButton);

  controls.append(searchForm, filterRow);

  const historyHost = createElement(document, "div", "quran-catalog-history");
  historyHost.hidden = true;

  const tafsirHost = createElement(document, "div", "quran-tafsir-host");

  const results = createElement(document, "div", "quran-catalog-results");
  results.setAttribute("aria-live", "polite");
  section.append(header, continueHost, catalogHeading, controls, historyHost, results, tafsirHost);

  // Floating "back to top" control: out of the filter panel, only visible after
  // the reader has scrolled past the first screen.
  const backToTop = createElement(document, "button", "quran-back-to-top");
  backToTop.type = "button";
  backToTop.setAttribute("aria-label", translate("quran.backToTop"));
  backToTop.setAttribute("title", translate("quran.backToTop"));
  backToTop.setAttribute("aria-hidden", "true");
  backToTop.innerHTML = ICONS.arrowUp;
  backToTop.addEventListener("click", () => {
    const view = document.defaultView ?? globalThis;
    view.scrollTo?.({ top: 0, behavior: "smooth" });
  });
  section.append(backToTop);
  const scrollView = document.defaultView;
  if (scrollView && typeof scrollView.addEventListener === "function") {
    let scrollFrame = null;
    const syncBackToTop = () => {
      if (scrollFrame !== null) return;
      scrollFrame = scrollView.requestAnimationFrame?.(() => {
        scrollFrame = null;
        const visible = (scrollView.scrollY ?? scrollView.pageYOffset ?? 0) >= 360;
        backToTop.classList.toggle("is-visible", visible);
        backToTop.setAttribute("aria-hidden", String(!visible));
      }) ?? null;
      if (scrollFrame === null) {
        const visible = (scrollView.scrollY ?? scrollView.pageYOffset ?? 0) >= 360;
        backToTop.classList.toggle("is-visible", visible);
        backToTop.setAttribute("aria-hidden", String(!visible));
      }
    };
    scrollView.addEventListener("scroll", syncBackToTop, { passive: true });
    syncBackToTop();
  }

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
        "quran-continue-link quran-btn quran-btn-primary"
      );
      link.setAttribute(
        "href",
        `/quran/surah/${lastRead.surah}/${lastRead.ayah}`
      );
      appendIcon(document, link, ICONS.arrowRight);
      appendText(link, "span", "quran-btn-label", translate("quran.continue.action"));
      const actions = createElement(document, "div", "quran-continue-actions");
      const clear = createElement(
        document,
        "button",
        "quran-continue-clear quran-btn quran-btn-secondary"
      );
      clear.type = "button";
      clear.append(createElement(
        document,
        "span",
        "quran-btn-label",
        translate("quran.continue.clear")
      ));
      clear.addEventListener("click", () => {
        onClearLastRead();
      });
      actions.append(link, clear);
      card.append(copy, actions);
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
      "quran-continue-link quran-btn quran-btn-primary"
    );
    link.setAttribute("href", "/quran/surah/1");
    appendIcon(document, link, ICONS.arrowRight);
    appendText(link, "span", "quran-btn-label", translate("quran.continue.startAction"));
    card.append(copy, link);
    continueHost.append(card);
  }

  function renderTafsirSection() {
    tafsirHost.replaceChildren();
    if (data.status !== "ready") return;

    const tafsirItems = [
      {
        sourceId: "tabari",
        titleKey: "quran.tafsir.tabariTitle",
        arabicKey: "quran.tafsir.tabariArabic",
        authorKey: "quran.tafsir.tabariAuthor",
        metaKey: "quran.tafsir.tabariMeta",
        url: "/quran/tafsir?source=tabari&volume=1&part=1&page=1",
        tone: "gold",
        badge: "26 Jilid"
      },
      {
        sourceId: "qurtubi",
        titleKey: "quran.tafsir.qurtubiTitle",
        arabicKey: "quran.tafsir.qurtubiArabic",
        authorKey: "quran.tafsir.qurtubiAuthor",
        metaKey: "quran.tafsir.qurtubiMeta",
        url: "/quran/tafsir?source=qurtubi&volume=1&part=1&page=1",
        tone: "green",
        badge: "20 Jilid"
      },
      {
        sourceId: "ibn-kathir",
        titleKey: "quran.tafsir.ibnKathirTitle",
        arabicKey: "quran.tafsir.ibnKathirArabic",
        authorKey: "quran.tafsir.ibnKathirAuthor",
        metaKey: "quran.tafsir.ibnKathirMeta",
        url: "/quran/tafsir?source=ibn-kathir&volume=1&part=1&page=1",
        tone: "teal",
        badge: "8 Jilid / 38 Bagian"
      }
    ];

    const q = typeof state.query === "string" ? state.query.trim().toLowerCase() : "";
    const filtered = q
      ? tafsirItems.filter((item) => {
          const t = translate(item.titleKey).toLowerCase();
          const ar = translate(item.arabicKey);
          const au = translate(item.authorKey).toLowerCase();
          return t.includes(q) || ar.includes(q) || au.includes(q) || "tafsir".includes(q);
        })
      : tafsirItems;

    if (q && !filtered.length) {
      tafsirHost.hidden = true;
      return;
    }
    tafsirHost.hidden = false;

    const sectionEl = createElement(document, "section", "quran-tafsir-overview");
    const overviewHeader = createElement(document, "div", "quran-tafsir-overview-header");
    const overviewTitle = createElement(
      document,
      "h2",
      "quran-tafsir-overview-title",
      translate("quran.tafsirSection.title")
    );
    const overviewDesc = createElement(
      document,
      "p",
      "quran-tafsir-overview-desc",
      translate("quran.tafsirSection.description")
    );
    overviewHeader.append(overviewTitle, overviewDesc);
    sectionEl.append(overviewHeader);

    const grid = createElement(document, "div", "quran-tafsir-cards-grid");
    for (const item of filtered) {
      const card = createElement(
      document,
      "article",
      `quran-tafsir-card quran-tafsir-card-${item.tone} quran-tafsir-card--${item.tone}`
    );
      card.setAttribute("data-source-id", item.sourceId);

      const cover = createElement(document, "div", "quran-tafsir-card-cover");
      const coverArabic = createElement(document, "span", "quran-tafsir-card-cover-arabic", translate(item.arabicKey));
      coverArabic.setAttribute("dir", "rtl");
      coverArabic.setAttribute("lang", "ar");
      const badge = createElement(document, "span", "quran-tafsir-card-badge", item.badge);
      cover.append(badge, coverArabic);

      const body = createElement(document, "div", "quran-tafsir-card-body");
      const itemTitle = createElement(document, "h3", "quran-tafsir-card-title", translate(item.titleKey));
      const author = createElement(document, "p", "quran-tafsir-card-author", translate(item.authorKey));
      const meta = createElement(document, "p", "quran-tafsir-card-meta", translate(item.metaKey));
      body.append(itemTitle, author, meta);

      const action = createElement(document, "div", "quran-tafsir-card-action");
      const link = createElement(
        document,
        "a",
        "quran-tafsir-card-btn quran-btn quran-btn-primary quran-btn-sm",
        translate("quran.tafsir.readBook")
      );
      link.setAttribute("href", item.url);
      link.setAttribute("aria-label", `${translate("quran.tafsir.readBook")}: ${translate(item.titleKey)}`);
      if (typeof onNavigate === "function") {
        link.addEventListener("click", (event) => {
          if (event?.preventDefault) {
            event.preventDefault();
            onNavigate(item.url);
          }
        });
      }
      action.append(link);

      card.append(cover, body, action);
      grid.append(card);
    }
    sectionEl.append(grid);
    tafsirHost.append(sectionEl);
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

  function updatePlaceCounts() {
    const chapters = Array.isArray(data.chapters) ? data.chapters : [];
    const totals = { all: chapters.length, makkah: 0, madinah: 0 };
    for (const chapter of chapters) {
      const place = chapter?.revelation_place;
      if (place === "makkah" || place === "madinah") totals[place] += 1;
    }
    for (const [place, node] of placeCounts) {
      if (!node) continue;
      node.textContent = chapters.length ? formatNumber(totals[place]) : "";
      node.hidden = chapters.length === 0;
    }
  }

  function updatePressed() {
    for (const button of tabButtons) {
      const active = button.dataset.tab === state.tab;
      button.setAttribute("aria-pressed", String(active));
      button.tabIndex = active ? 0 : -1;
    }
    for (const button of placeButtons) {
      const active = button.dataset.place === state.revelationPlace;
      button.setAttribute("aria-pressed", String(active));
      button.tabIndex = active ? 0 : -1;
    }
    savedToggle.setAttribute("aria-pressed", String(state.savedOnly));
    sortButton.setAttribute("aria-pressed", String(state.sortDirection === "desc"));
    updatePlaceCounts();
  }

  function handleSavedToggle(identity, saved) {
    const updated = onToggleSaved(identity, saved);
    if (updated !== false && state.savedOnly) renderResults();
    return updated;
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
    renderTafsirSection();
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
    const items = state.savedOnly
      ? selection.items.filter((item) => {
        const identity = getQuranSavedItemIdentity(state.tab, item);
        return identity && isSavedItem(identity.type, identity.id);
      })
      : selection.items;
    const visibleItems = new Set(items);
    const promotedItems = selection.promotedItems.filter((item) => visibleItems.has(item));
    const status = getQuranCatalogStatus({
      status: data.status,
      error: data.error,
      items: state.tab === "juz" ? data.juzs : data.chapters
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
      renderMessage(
        "empty",
        translate(state.savedOnly && selection.items.length ? "saved.empty" : "quran.empty")
      );
      return;
    }
    if (!selection.items.length) {
      renderMessage("empty", translate(state.savedOnly ? "saved.empty" : "quran.noResults"));
      return;
    }
    if (!items.length) {
      renderMessage("empty", translate("saved.empty"));
      return;
    }

    results.replaceChildren();
    results.setAttribute("aria-busy", "false");

    if (promotedItems.length) {
      const promotedSection = createElement(document, "section", "quran-catalog-promoted");
      promotedSection.append(
        createElement(document, "h2", "quran-catalog-subtitle", translate("quran.promoted"))
      );
      const promotedList = createElement(document, "ul", "quran-catalog-list");
      for (const chapter of promotedItems) {
        promotedList.append(makeCatalogItem(document, chapter, state, {
          translate,
          formatNumber,
          onNavigate,
          promoted: true,
          targetAyah: Number.isInteger(promotedAyahBySurah?.[chapter?.id])
            ? promotedAyahBySurah[chapter.id]
            : null,
          isSavedItem,
          onToggleSaved: handleSavedToggle
        }));
      }
      promotedSection.append(promotedList);
      results.append(promotedSection);
    }

    const list = createElement(document, "ul", "quran-catalog-list");
    for (const item of items) {
      list.append(makeCatalogItem(document, item, state, {
        translate,
        formatNumber,
        onNavigate,
        isSavedItem,
        onToggleSaved: handleSavedToggle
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
      searchClear.hidden = next.query.length === 0;
    }
    if (next.revelationPlace !== undefined &&
        REVELATION_PLACES.includes(next.revelationPlace)) {
      state.revelationPlace = next.revelationPlace;
    }
    if (next.sortDirection !== undefined) {
      state.sortDirection = next.sortDirection === "desc" ? "desc" : "asc";
      sortLabel.textContent = translate(
        `quran.sort.${state.sortDirection === "asc" ? "ascending" : "descending"}`
      );
    }
    if (next.savedOnly !== undefined) state.savedOnly = next.savedOnly === true;
    updatePressed();
    renderContinueCard();
    renderHistory();
    renderResults();
  }

  searchInput.addEventListener("input", (event) => {
    state.query = event?.target?.value ?? "";
    searchClear.hidden = state.query.length === 0;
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
