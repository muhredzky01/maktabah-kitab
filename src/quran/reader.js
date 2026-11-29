import {
  footnoteEntries,
  footnoteForIndex,
  splitTranslationFootnotes
} from "./footnotes.js";

export const VERSE_PAGE_SIZE = 20;
export const MAX_VERSE_PAGES = 15;
export const MAX_AYAH_COUNT = 286;
export const ARABIC_SIZES = ["S", "M", "L", "XL"];
export const TRANSLATION_SIZES = ["S", "M", "L"];
export const READER_MODES = ["verse", "arabic", "translation"];

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const COPY_KINDS = ["arabic", "translation", "full"];

export function toArabicDigits(value) {
  return String(value).replace(/\d/gu, (digit) => ARABIC_DIGITS[Number(digit)]);
}

export function getVerseKey(surah, ayah) {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null;
  if (!Number.isInteger(ayah) || ayah < 1 || ayah > MAX_AYAH_COUNT) return null;
  return `${surah}:${ayah}`;
}

export function normalizeVerse(verse, chapterId) {
  if (!verse || typeof verse !== "object") return null;
  const ayah = verse.verse_number;
  if (!Number.isInteger(ayah) || ayah < 1 || ayah > MAX_AYAH_COUNT) return null;
  if (typeof verse.text_uthmani !== "string" || !verse.text_uthmani) return null;

  const chapter = Number.isInteger(verse.chapter_id) ? verse.chapter_id : chapterId;
  const key = typeof verse.verse_key === "string" && /^\d+:\d+$/u.test(verse.verse_key)
    ? verse.verse_key
    : getVerseKey(chapter, ayah);
  if (!key) return null;

  return {
    key,
    chapterId: chapter,
    ayah,
    arabic: verse.text_uthmani,
    translations: Array.isArray(verse.translations)
      ? verse.translations
        .filter((translation) => typeof translation?.text === "string" && translation.text)
        .map((translation) => ({
          resourceId: translation.resource_id,
          resourceName: translation.resource_name,
          text: translation.text,
          footNotes: translation.foot_notes
        }))
      : []
  };
}

export function normalizeVersePage(payload, chapterId) {
  const source = Array.isArray(payload) ? payload : payload?.verses;
  if (!Array.isArray(source)) return [];
  return source
    .map((verse) => normalizeVerse(verse, chapterId))
    .filter(Boolean);
}

export function mergeVersePages(existing = [], incoming = []) {
  const merged = [];
  const seen = new Set();
  for (const verse of [...existing, ...incoming]) {
    if (!verse || typeof verse.key !== "string" || seen.has(verse.key)) continue;
    seen.add(verse.key);
    merged.push(verse);
  }
  return merged;
}

export function limitInitialVerses(verses = []) {
  return Array.isArray(verses) ? verses.slice(0, VERSE_PAGE_SIZE) : [];
}

export function getNextVersePage(loadedCount, total = null) {
  if (!Number.isInteger(loadedCount) || loadedCount < 0) return null;
  if (Number.isInteger(total) && loadedCount >= total) return null;
  const nextPage = loadedCount === 0
    ? 1
    : Math.floor((loadedCount - 1) / VERSE_PAGE_SIZE) + 2;
  if (nextPage < 1 || nextPage > MAX_VERSE_PAGES) return null;
  return nextPage;
}

export function shouldShowBasmalah(chapter) {
  if (!chapter || chapter.bismillah_pre !== true) return false;
  return chapter.id !== 1 && chapter.id !== 9;
}

export function findVerseIndex(verses, reference) {
  if (!Array.isArray(verses)) return -1;
  return verses.findIndex((verse) =>
    verse?.key === reference || verse?.ayah === reference
  );
}

/** Returns the juz containing a surah, using provider metadata only. */
export function findJuzForSurah(juzs, surahId) {
  if (!Array.isArray(juzs) || !Number.isInteger(surahId)) return null;
  for (const juz of juzs) {
    const mapping = juz?.verse_mapping;
    if (!mapping || typeof mapping !== "object") continue;
    const range = mapping[String(surahId)];
    if (typeof range !== "string" || !range) continue;
    const number = Number.isInteger(juz.juz_number)
      ? juz.juz_number
      : Number.isInteger(juz.id) ? juz.id : null;
    return { number, range };
  }
  return null;
}

/**
 * Builds the text a reader may copy on purpose. It only ever contains text
 * that the provider already rendered on screen; nothing is reconstructed.
 */
export function formatAyahCopyText(verse, chapter, kind = "full") {
  if (!verse || typeof verse.arabic !== "string") return "";
  const name = chapter?.name_latin ?? "";
  const reference = `QS. ${name ? `${name} ` : ""}${verse.chapterId}:${verse.ayah}`.trim();
  const translations = (verse.translations || [])
    .map((translation) => translation.text)
    .filter((text) => typeof text === "string" && text)
    .join("\n\n");

  if (kind === "arabic") return verse.arabic;
  if (kind === "translation") return [translations, reference].filter(Boolean).join("\n\n");
  if (!COPY_KINDS.includes(kind)) return "";
  return [verse.arabic, translations, reference].filter(Boolean).join("\n\n");
}

export function getReaderPreferences(settings = {}) {
  const preferences = settings && typeof settings === "object" ? settings : {};
  const showTranslation = typeof preferences.showTranslation === "boolean"
    ? preferences.showTranslation
    : true;
  const mode = READER_MODES.includes(preferences.mode)
    ? preferences.mode
    : showTranslation ? "verse" : "arabic";

  return {
    arabSize: ARABIC_SIZES.includes(preferences.arabSize) ? preferences.arabSize : "M",
    transSize: TRANSLATION_SIZES.includes(preferences.transSize)
      ? preferences.transSize
      : "M",
    showTranslation,
    mode
  };
}

export function changeReaderPreference(preferences, key, value) {
  const current = getReaderPreferences(preferences);
  if (key === "showTranslation") {
    return {
      ...current,
      showTranslation: Boolean(value),
      mode: value ? "verse" : "arabic"
    };
  }
  if (key === "mode") {
    if (!READER_MODES.includes(value)) return current;
    return {
      ...current,
      mode: value,
      showTranslation: value !== "arabic"
    };
  }
  if (key === "arabSize" && ARABIC_SIZES.includes(value)) {
    return { ...current, arabSize: value };
  }
  if (key === "transSize" && TRANSLATION_SIZES.includes(value)) {
    return { ...current, transSize: value };
  }
  return current;
}

export function createLastReadRecorder({
  store,
  delayMs = 700,
  setTimeoutImpl = globalThis.setTimeout,
  clearTimeoutImpl = globalThis.clearTimeout,
  onError = () => {}
} = {}) {
  let pending = null;
  let timer = null;

  function cancel() {
    if (timer !== null) {
      clearTimeoutImpl?.(timer);
      timer = null;
    }
  }

  function flush() {
    cancel();
    if (!pending) return false;
    const position = pending;
    pending = null;
    try {
      store?.writeLastRead(position);
      return true;
    } catch (error) {
      onError(error);
      return false;
    }
  }

  function record(position) {
    if (!Number.isInteger(position?.surah) || position.surah < 1 || position.surah > 114) {
      return false;
    }
    if (!Number.isInteger(position?.ayah) || position.ayah < 1 ||
        position.ayah > MAX_AYAH_COUNT) {
      return false;
    }
    pending = { surah: position.surah, ayah: position.ayah };
    cancel();
    timer = setTimeoutImpl?.(() => {
      timer = null;
      flush();
    }, delayMs);
    return true;
  }

  return { record, flush, cancel, hasPending: () => pending !== null };
}

function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const READER_ICONS = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 12H5m0 0 6-6m-6 6 6 6"></path></svg>',
  bookmark: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4h10v16l-5-3.6L7 20Z"></path></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z"></path><path d="M4 5.5V21"></path></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.2"></circle><path d="M12 3v2.2M12 18.8V21M4.2 7.5l1.9 1.1M17.9 15.4l1.9 1.1M4.2 16.5l1.9-1.1M17.9 8.6l1.9-1.1"></path></svg>'
};

function appendReaderIcon(document, container, markup) {
  const icon = createElement(document, "span", "quran-icon");
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = markup;
  container.append(icon);
  return icon;
}

function makeTranslationBlock(document, translation, { translate, onFootnote, showSource }) {
  const block = createElement(document, "p", "quran-ayah-translation");
  block.setAttribute("lang", "id");
  block.setAttribute("dir", "ltr");
  block.setAttribute("translate", "no");

  if (showSource && translation.resourceName) {
    const source = createElement(
      document,
      "span",
      "quran-translation-source",
      translation.resourceName
    );
    source.setAttribute("dir", "ltr");
    block.append(source);
  }

  const entries = footnoteEntries(translation.footNotes);
  const parts = splitTranslationFootnotes(translation.text);
  if (!parts.length) {
    block.textContent = translation.text;
    return block;
  }

  for (const part of parts) {
    if (part.type === "text") {
      block.append(document.createTextNode(part.text));
      continue;
    }
    const button = createElement(
      document,
      "button",
      "quran-footnote-button",
      part.index
    );
    button.type = "button";
    button.setAttribute(
      "aria-label",
      translate("quran.footnote.open", { number: part.index })
    );
    button.addEventListener("click", () => onFootnote({
      index: part.index,
      text: footnoteForIndex(entries, part.index)
    }));
    block.append(button);
  }
  return block;
}

function makeAyahBlock(document, verse, preferences, options) {
  const {
    translate,
    showTranslationSource = false,
    onToggleBookmark = () => {},
    onTogglePin = () => {},
    onOpenStudy = () => {},
    onCopy = () => {},
    onShare = () => {},
    onFootnote = () => {},
    isBookmarked = false,
    isPinned = false,
    hasNote = false
  } = options;

  const block = createElement(document, "li", "quran-ayah");
  block.id = `quran-ayah-${verse.chapterId}-${verse.ayah}`;
  block.setAttribute("data-verse-key", verse.key);
  const meta = createElement(document, "div", "quran-ayah-meta");
  const reference = createElement(
    document,
    "button",
    "quran-ayah-reference",
    verse.key
  );
  reference.type = "button";
  reference.setAttribute(
    "aria-label",
    translate("quran.study.open", { verseKey: verse.key })
  );
  reference.addEventListener("click", () => onOpenStudy(verse, "ayat"));
  meta.append(reference);

  if (hasNote) {
    const noteFlag = createElement(document, "span", "quran-ayah-note-flag", "✎");
    noteFlag.setAttribute("aria-hidden", "true");
    meta.append(noteFlag);
  }

  const actions = createElement(document, "div", "quran-ayah-actions");

  const bookmarkButton = createElement(
    document,
    "button",
    `quran-ayah-bookmark-button${isBookmarked ? " is-bookmarked" : ""}`,
    isBookmarked ? "★" : "☆"
  );
  bookmarkButton.type = "button";
  bookmarkButton.setAttribute(
    "aria-label",
    translate(isBookmarked ? "quran.bookmark.remove" : "quran.bookmark.add", {
      verseKey: verse.key
    })
  );
  bookmarkButton.setAttribute("aria-pressed", String(isBookmarked));
  bookmarkButton.addEventListener("click", () => onToggleBookmark(verse.key));
  actions.append(bookmarkButton);

  const menuToggle = createElement(
    document,
    "button",
    "quran-ayah-menu-toggle",
    "⋯"
  );
  menuToggle.type = "button";
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute(
    "aria-label",
    translate("quran.ayah.more", { verseKey: verse.key })
  );
  actions.append(menuToggle);

  meta.append(actions);
  block.append(meta);

  const menu = createElement(document, "div", "quran-ayah-menu");
  menu.hidden = true;
  menu.setAttribute("role", "group");
  menu.setAttribute(
    "aria-label",
    translate("quran.ayah.actions", { verseKey: verse.key })
  );

  function addMenuButton(className, labelKey, handler) {
    const button = createElement(
      document,
      "button",
      `quran-ayah-menu-button ${className}`,
      translate(labelKey)
    );
    button.type = "button";
    button.addEventListener("click", () => {
      menu.hidden = true;
      menuToggle.setAttribute("aria-expanded", "false");
      handler();
    });
    menu.append(button);
    return button;
  }

  addMenuButton("quran-ayah-study-button", "quran.study.action", () =>
    onOpenStudy(verse, "ayat")
  );
  addMenuButton("quran-ayah-copy-arabic", "quran.copy.arabic", () =>
    onCopy(verse, "arabic")
  );
  addMenuButton("quran-ayah-copy-translation", "quran.copy.translation", () =>
    onCopy(verse, "translation")
  );
  addMenuButton("quran-ayah-copy-full", "quran.copy.full", () =>
    onCopy(verse, "full")
  );
  addMenuButton("quran-ayah-share", "quran.share.action", () => onShare(verse));

  const noteButton = addMenuButton(
    "quran-ayah-note-button",
    hasNote ? "quran.study.noteEdit" : "quran.study.noteAdd",
    () => onOpenStudy(verse, "note")
  );
  noteButton.setAttribute("aria-pressed", String(hasNote));

  const pinButton = addMenuButton(
    `quran-ayah-pin-button${isPinned ? " is-pinned" : ""}`,
    isPinned ? "quran.compare.removePin" : "quran.compare.addPin",
    () => onTogglePin(verse.key)
  );
  pinButton.setAttribute("aria-pressed", String(isPinned));

  menuToggle.addEventListener("click", () => {
    menu.hidden = !menu.hidden;
    menuToggle.setAttribute("aria-expanded", String(!menu.hidden));
  });

  block.append(menu);

  if (preferences.mode !== "translation") {
    const arabic = createElement(document, "p", "quran-ayah-arabic", verse.arabic);
    arabic.setAttribute("lang", "ar");
    arabic.setAttribute("dir", "rtl");
    arabic.setAttribute("translate", "no");
    const marker = createElement(
      document,
      "span",
      "quran-ayah-marker",
      `﴿${toArabicDigits(verse.ayah)}﴾`
    );
    marker.setAttribute("aria-hidden", "true");
    arabic.append(marker);
    block.append(arabic);
  }

  if (preferences.mode !== "arabic" && preferences.showTranslation) {
    for (const translation of verse.translations) {
      block.append(makeTranslationBlock(document, translation, {
        translate,
        onFootnote,
        showSource: showTranslationSource || verse.translations.length > 1
      }));
    }
  }

  return block;
}

const QURAN_PAGE_SIZE = 20;
const STUDY_TABS = ["ayat", "tafsir", "note"];
const STUDY_TAB_KEYS = {
  ayat: "quran.study.tab.ayat",
  tafsir: "quran.study.tab.tafsir",
  note: "quran.study.tab.note"
};

export function mountQuranReader({
  root,
  chapter,
  verses = [],
  status = "ready",
  error = null,
  routeAyah = null,
  preferences: initialPreferences = {},
  basmalah = "",
  hasMore = false,
  juzs = [],
  bookmarkedKeys = new Set(),
  pinnedKeys = new Set(),
  notes = {},
  translate = (key, values = {}) => {
    let text = key;
    for (const [k, v] of Object.entries(values)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, "gu"), v);
    }
    return text;
  },
  formatNumber = (value) => String(value),
  onLoadMore = () => {},
  onRetry = () => {},
  onSettingsChange = () => {},
  onVisibleVerse = () => {},
  onToggleBookmark = () => {},
  onTogglePin = () => {},
  onSaveNote = () => {},
  onCopy = () => {},
  onShare = () => {}
} = {}) {
  if (!root?.ownerDocument) {
    throw new TypeError("Elemen pembaca Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const state = {
    preferences: getReaderPreferences(initialPreferences),
    verses: Array.isArray(verses) ? verses.slice() : [],
    hasMore,
    pageIndex: 1,
    footnote: null,
    bookmarkedKeys: new Set(bookmarkedKeys),
    pinnedKeys: new Set(pinnedKeys),
    notes: { ...(notes && typeof notes === "object" ? notes : {}) },
    study: { verseKey: null, tab: "ayat" }
  };

  const section = createElement(document, "section", "quran-reader");
  const header = createElement(document, "header", "quran-reader-header");
  const heading = createElement(document, "div", "quran-reader-heading");
  const title = createElement(
    document,
    "h1",
    "quran-reader-title",
    chapter?.name_latin ?? ""
  );
  heading.append(title);
  if (chapter?.name_arabic) {
    const arabicTitle = createElement(
      document,
      "span",
      "quran-reader-arabic-title",
      chapter.name_arabic
    );
    arabicTitle.setAttribute("lang", "ar");
    arabicTitle.setAttribute("dir", "rtl");
    arabicTitle.setAttribute("translate", "no");
    heading.append(arabicTitle);
  }

  const meta = createElement(document, "p", "quran-reader-meta");
  const metaParts = [];
  if (chapter?.revelation_place) {
    metaParts.push(translate(
      chapter.revelation_place.toLowerCase() === "makkah"
        ? "quran.place.makkah"
        : "quran.place.madinah"
    ));
  }
  if (Number.isFinite(chapter?.verses_count)) {
    metaParts.push(translate("quran.verses", { count: formatNumber(chapter.verses_count) }));
  }
  if (Number.isFinite(chapter?.revelation_order)) {
    metaParts.push(translate("quran.revelationOrder", {
      order: formatNumber(chapter.revelation_order)
    }));
  }
  const juz = findJuzForSurah(juzs, chapter?.id);
  if (juz?.number) {
    metaParts.push(translate("quran.juz", { number: formatNumber(juz.number) }));
  }
  meta.textContent = metaParts.join(" • ");
  header.append(heading, meta);

  const toolbar = createElement(document, "div", "quran-reader-toolbar");
  const backLink = createElement(
    document,
    "a",
    "quran-reader-back quran-btn quran-btn-ghost"
  );
  backLink.setAttribute("href", "/quran");
  backLink.setAttribute("aria-label", translate("quran.reader.back"));
  backLink.setAttribute("title", translate("quran.reader.back"));
  appendReaderIcon(document, backLink, READER_ICONS.back);
  const backLabel = createElement(
    document,
    "span",
    "quran-btn-label",
    translate("quran.reader.back")
  );
  backLink.append(backLabel);

  const toolbarActions = createElement(document, "div", "quran-reader-toolbar-actions");

  const bookmarksLink = createElement(
    document,
    "a",
    "quran-reader-bookmarks-link quran-btn quran-btn-secondary"
  );
  bookmarksLink.setAttribute("href", "/quran/bookmarks");
  bookmarksLink.setAttribute("aria-label", translate("quran.bookmarks.title"));
  bookmarksLink.setAttribute("title", translate("quran.bookmarks.title"));
  appendReaderIcon(document, bookmarksLink, READER_ICONS.bookmark);
  const bookmarksLabel = createElement(
    document,
    "span",
    "quran-btn-label",
    translate("quran.bookmarks.title")
  );
  bookmarksLink.append(bookmarksLabel);

  const tafsirLink = createElement(
    document,
    "a",
    "quran-reader-tafsir-link quran-btn quran-btn-primary quran-btn-lite"
  );
  tafsirLink.setAttribute("href", "/quran/tafsir");
  tafsirLink.setAttribute("aria-label", translate("quran.tafsir.open"));
  tafsirLink.setAttribute("title", translate("quran.tafsir.open"));
  appendReaderIcon(document, tafsirLink, READER_ICONS.book);
  const tafsirLabel = createElement(
    document,
    "span",
    "quran-btn-label",
    translate("quran.tafsir.open")
  );
  tafsirLink.append(tafsirLabel);

  const mushafLink = createElement(
    document,
    "a",
    "quran-reader-mushaf-link quran-btn quran-btn-primary quran-btn-lite"
  );
  mushafLink.setAttribute("href", "/quran/mushaf");
  mushafLink.setAttribute("aria-label", translate("quran.mushaf.openPage"));
  mushafLink.setAttribute("title", translate("quran.mushaf.openPage"));
  appendReaderIcon(document, mushafLink, READER_ICONS.book);
  mushafLink.append(createElement(
    document,
    "span",
    "quran-btn-label",
    translate("quran.mushaf.openPage")
  ));

  const settingsButton = createElement(
    document,
    "button",
    "quran-reader-settings-toggle quran-btn quran-btn-secondary quran-settings-trigger"
  );
  settingsButton.type = "button";
  settingsButton.setAttribute("aria-expanded", "false");
  settingsButton.setAttribute("aria-controls", "quran-reader-settings");
  settingsButton.setAttribute("aria-label", translate("quran.settings.open"));
  settingsButton.setAttribute("title", translate("quran.settings.open"));
  appendReaderIcon(document, settingsButton, READER_ICONS.gear);
  const settingsLabel = createElement(
    document,
    "span",
    "quran-btn-label",
    translate("quran.settings.open")
  );
  const settingsSummary = createElement(document, "span", "quran-settings-summary");
  settingsSummary.setAttribute("aria-hidden", "true");
  settingsButton.append(settingsLabel, settingsSummary);

  toolbarActions.append(mushafLink, bookmarksLink, tafsirLink, settingsButton);
  toolbar.append(backLink, toolbarActions);

  const settingsPanel = createElement(document, "div", "quran-reader-settings");
  settingsPanel.id = "quran-reader-settings";
  settingsPanel.hidden = true;
  settingsPanel.setAttribute("role", "group");
  settingsPanel.setAttribute("aria-label", translate("quran.settings.open"));
  const settingsClose = createElement(
    document,
    "button",
    "quran-reader-settings-close quran-btn quran-btn-secondary",
    translate("quran.close")
  );
  settingsClose.type = "button";
  settingsClose.setAttribute("aria-label", translate("quran.close"));
  settingsClose.addEventListener("click", () => {
    settingsPanel.hidden = true;
    settingsButton.setAttribute("aria-expanded", "false");
    settingsLabel.textContent = translate("quran.settings.open");
  });

  // Reading mode (verse / Arabic only / translation only) as a segmented control.
  const modeGroup = createElement(document, "div", "quran-reader-setting quran-reader-mode");
  modeGroup.append(createElement(
    document,
    "span",
    "quran-reader-setting-label",
    translate("quran.settings.mode")
  ));
  const modeTrack = createElement(document, "div", "quran-segmented quran-mode-track");
  const MODE_ICONS = {
    verse: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="6.6" rx="2"></rect><rect x="4" y="13.4" width="16" height="6.6" rx="2"></rect></svg>',
    arabic: '<span class="quran-mode-glyph" lang="ar" aria-hidden="true">ع</span>',
    translation: '<span class="quran-mode-glyph" aria-hidden="true">A</span>'
  };
  const modeButtons = READER_MODES.map((mode) => {
    const button = createElement(document, "button", "quran-mode-button");
    button.type = "button";
    button.dataset.mode = mode;
    button.setAttribute("aria-pressed", "false");
    appendReaderIcon(document, button, MODE_ICONS[mode]);
    button.append(createElement(
      document,
      "span",
      "quran-mode-label",
      translate(`quran.mode.${mode}`)
    ));
    button.addEventListener("click", () => updatePreference("mode", mode));
    modeTrack.append(button);
    return button;
  });
  modeGroup.append(modeTrack);

  // Sizes use compact steppers (A- / value / A+) instead of a wide row of
  // S/M/L/XL pills, so the panel stays on one line per setting.
  const steppers = [];
  function makeSizeStepper(sizeKey, sizes, labelText) {
    const group = createElement(document, "div", "quran-reader-setting quran-size-stepper");
    group.append(createElement(
      document,
      "span",
      "quran-reader-setting-label",
      labelText
    ));
    const control = createElement(document, "div", "quran-size-stepper-control");
    const decrease = createElement(
      document,
      "button",
      "quran-size-step quran-size-step-down",
      "A-"
    );
    decrease.type = "button";
    decrease.setAttribute("aria-label", translate("quran.settings.decrease"));
    decrease.setAttribute("title", translate("quran.settings.decrease"));
    const value = createElement(document, "span", "quran-size-value");
    value.setAttribute("aria-live", "polite");
    const increase = createElement(
      document,
      "button",
      "quran-size-step quran-size-step-up",
      "A+"
    );
    increase.type = "button";
    increase.setAttribute("aria-label", translate("quran.settings.increase"));
    increase.setAttribute("title", translate("quran.settings.increase"));
    const shift = (delta) => {
      const index = sizes.indexOf(state.preferences[sizeKey]);
      const target = sizes[Math.min(sizes.length - 1, Math.max(0, index + delta))];
      updatePreference(sizeKey, target);
    };
    decrease.addEventListener("click", () => shift(-1));
    increase.addEventListener("click", () => shift(1));
    control.append(decrease, value, increase);
    group.append(control);
    steppers.push({ sizeKey, sizes, value, decrease, increase });
    return group;
  }

  const arabSizeGroup = makeSizeStepper(
    "arabSize",
    ARABIC_SIZES,
    translate("quran.settings.arabSize")
  );
  const transSizeGroup = makeSizeStepper(
    "transSize",
    TRANSLATION_SIZES,
    translate("quran.settings.transSize")
  );

  const translationSetting = createElement(
    document,
    "div",
    "quran-reader-setting quran-translation-setting"
  );
  translationSetting.append(createElement(
    document,
    "span",
    "quran-reader-setting-label",
    translate("quran.settings.showTranslation")
  ));
  const translationToggle = createElement(
    document,
    "button",
    "quran-reader-translation-toggle quran-switch"
  );
  translationToggle.type = "button";
  translationToggle.setAttribute("role", "switch");
  translationToggle.setAttribute("aria-checked", "true");
  const translationSwitchLabel = createElement(document, "span", "quran-switch-label");
  const translationTrack = createElement(document, "span", "quran-switch-track");
  translationTrack.setAttribute("aria-hidden", "true");
  translationTrack.append(createElement(document, "span", "quran-switch-thumb"));
  translationToggle.append(translationSwitchLabel, translationTrack);
  translationToggle.addEventListener("click", () =>
    updatePreference("showTranslation", !state.preferences.showTranslation)
  );
  translationSetting.append(translationToggle);

  settingsPanel.append(
    settingsClose,
    modeGroup,
    arabSizeGroup,
    transSizeGroup,
    translationSetting
  );

  const content = createElement(document, "div", "quran-reader-content");
  const list = createElement(document, "ol", "quran-ayah-list");
  const statusBox = createElement(document, "p", "quran-reader-status");
  statusBox.setAttribute("role", "status");
  statusBox.setAttribute("aria-live", "polite");
  const announcement = createElement(document, "p", "quran-reader-announcement");
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-live", "polite");

  const moreButton = createElement(
    document,
    "button",
    "quran-reader-more",
    translate("quran.reader.loadMore")
  );
  moreButton.type = "button";
  moreButton.addEventListener("click", () => onLoadMore());

  const retryButton = createElement(
    document,
    "button",
    "quran-reader-retry",
    translate("quran.retry")
  );
  retryButton.type = "button";
  retryButton.addEventListener("click", () => onRetry());

  content.append(statusBox, list, moreButton, retryButton, announcement);
  const pageNav = createElement(document, "nav", "quran-reader-page-nav");
  pageNav.setAttribute("aria-label", translate("quran.reader.pageNavigation"));
  const pagePrevious = createElement(
    document,
    "button",
    "quran-reader-page-previous quran-btn quran-btn-secondary",
    translate("quran.reader.pagePrevious")
  );
  pagePrevious.type = "button";
  pagePrevious.setAttribute("aria-label", translate("quran.reader.pagePrevious"));
  pagePrevious.setAttribute("title", translate("quran.reader.pagePrevious"));
  const pageStatus = createElement(document, "span", "quran-reader-page-status");
  const pageNext = createElement(
    document,
    "button",
    "quran-reader-page-next quran-btn quran-btn-primary",
    translate("quran.reader.pageNext")
  );
  pageNext.type = "button";
  pageNext.setAttribute("aria-label", translate("quran.reader.pageNext"));
  pageNext.setAttribute("title", translate("quran.reader.pageNext"));
  pageNav.append(pagePrevious, pageStatus, pageNext);

  const footnotePanel = createElement(document, "div", "quran-footnote-panel");
  footnotePanel.hidden = true;
  footnotePanel.setAttribute("role", "dialog");
  footnotePanel.setAttribute("aria-modal", "false");
  const footnoteText = createElement(document, "p", "quran-footnote-text");
  const footnoteClose = createElement(
    document,
    "button",
    "quran-footnote-close",
    translate("quran.close")
  );
  footnoteClose.type = "button";
  footnoteClose.addEventListener("click", () => {
    footnotePanel.hidden = true;
    state.footnote = null;
    footnoteClose.blur?.();
  });
  footnotePanel.append(footnoteText, footnoteClose);

  // Study Mode drawer (Fase 3): all content comes from the API response that
  // is already on screen. Tafsir is never invented; it stays explicitly empty.
  const study = createElement(document, "aside", "quran-study");
  study.hidden = true;
  study.setAttribute("role", "dialog");
  study.setAttribute("aria-modal", "false");
  study.setAttribute("aria-label", translate("quran.study.title"));

  const studyHeader = createElement(document, "div", "quran-study-header");
  const studyTitle = createElement(
    document,
    "h2",
    "quran-study-title",
    translate("quran.study.title")
  );
  const studyClose = createElement(
    document,
    "button",
    "quran-study-close",
    translate("quran.close")
  );
  studyClose.type = "button";

  let studyTrigger = null;

  function closeStudy() {
    if (study.hidden) return;
    study.hidden = true;
    state.study.verseKey = null;
    studyTrigger?.focus?.();
    studyTrigger = null;
  }

  studyClose.addEventListener("click", closeStudy);
  study.addEventListener("keydown", (event) => {
    if (event?.key !== "Escape") return;
    event.preventDefault?.();
    closeStudy();
  });
  studyHeader.append(studyTitle, studyClose);

  const studyTabs = createElement(document, "div", "quran-study-tabs");
  studyTabs.setAttribute("role", "tablist");
  const studyTabButtons = STUDY_TABS.map((tab) => {
    const button = createElement(
      document,
      "button",
      "quran-study-tab",
      translate(STUDY_TAB_KEYS[tab])
    );
    button.type = "button";
    button.dataset.tab = tab;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", "false");
    button.addEventListener("click", () => setStudyTab(tab));
    studyTabs.append(button);
    return button;
  });

  const studyBody = createElement(document, "div", "quran-study-body");
  const studyReference = createElement(document, "p", "quran-study-reference");
  const studyArabic = createElement(document, "p", "quran-study-arabic");
  studyArabic.setAttribute("lang", "ar");
  studyArabic.setAttribute("dir", "rtl");
  studyArabic.setAttribute("translate", "no");
  const studyTranslations = createElement(document, "div", "quran-study-translations");
  const studySource = createElement(document, "p", "quran-study-source");

  const studyAyatPanel = createElement(document, "div", "quran-study-panel");
  studyAyatPanel.dataset.panel = "ayat";
  studyAyatPanel.append(studyReference, studyArabic, studyTranslations, studySource);

  const studyTafsirPanel = createElement(document, "div", "quran-study-panel");
  studyTafsirPanel.dataset.panel = "tafsir";
  studyTafsirPanel.append(
    createElement(
      document,
      "p",
      "quran-study-tafsir-status",
      translate("quran.study.tafsirPageDescription")
    )
  );
  const studyTafsirLink = createElement(
    document,
    "a",
    "quran-study-tafsir-link",
    translate("quran.tafsir.open")
  );
  studyTafsirLink.setAttribute("href", "/quran/tafsir");
  studyTafsirPanel.append(studyTafsirLink);

  const studyNotePanel = createElement(document, "div", "quran-study-panel");
  studyNotePanel.dataset.panel = "note";
  const noteLabel = createElement(
    document,
    "label",
    "quran-study-note-label",
    translate("quran.study.noteLabel")
  );
  const noteInput = createElement(document, "textarea", "quran-study-note-input");
  noteInput.setAttribute("rows", "4");
  noteLabel.append(noteInput);
  const noteSave = createElement(
    document,
    "button",
    "quran-study-note-save",
    translate("quran.study.noteSave")
  );
  noteSave.type = "button";
  const noteStatus = createElement(document, "p", "quran-study-note-status");
  noteStatus.setAttribute("role", "status");
  noteStatus.setAttribute("aria-live", "polite");
  noteSave.addEventListener("click", () => {
    if (!state.study.verseKey) return;
    try {
      onSaveNote(state.study.verseKey, noteInput.value);
      state.notes[state.study.verseKey] = noteInput.value.trim();
      noteStatus.textContent = translate("quran.study.noteSaved");
      renderVerses();
    } catch {
      noteStatus.textContent = translate("quran.study.noteError");
    }
  });
  studyNotePanel.append(noteLabel, noteSave, noteStatus);

  studyBody.append(studyAyatPanel, studyTafsirPanel, studyNotePanel);

  const studyFooter = createElement(document, "div", "quran-study-footer");
  const studyPrevious = createElement(
    document,
    "button",
    "quran-study-previous",
    translate("quran.reader.previous")
  );
  studyPrevious.type = "button";
  const studyNext = createElement(
    document,
    "button",
    "quran-study-next",
    translate("quran.reader.next")
  );
  studyNext.type = "button";
  studyPrevious.addEventListener("click", () => stepStudy(-1));
  studyNext.addEventListener("click", () => stepStudy(1));
  studyFooter.append(studyPrevious, studyNext);

  study.append(studyHeader, studyTabs, studyBody, studyFooter);

  const navigation = createElement(document, "nav", "quran-reader-navigation");
  const previous = createElement(
    document,
    "a",
    "quran-reader-previous",
    translate("quran.reader.previous")
  );
  const next = createElement(
    document,
    "a",
    "quran-reader-next",
    translate("quran.reader.next")
  );
  const jumpLabel = createElement(
    document,
    "label",
    "quran-reader-jump-label",
    translate("quran.reader.jump")
  );
  const jumpInput = createElement(document, "input", "quran-reader-jump");
  jumpInput.type = "number";
  jumpInput.min = "1";
  jumpInput.setAttribute("inputmode", "numeric");
  jumpInput.setAttribute("aria-label", translate("quran.reader.jump"));
  if (Number.isFinite(chapter?.verses_count)) {
    jumpInput.max = String(chapter.verses_count);
  }
  jumpLabel.append(jumpInput);
  navigation.append(previous, jumpLabel, next);

  const attribution = createElement(
    document,
    "p",
    "quran-attribution",
    translate("quran.attribution")
  );

  section.append(
    header,
    toolbar,
    settingsPanel,
    content,
    pageNav,
    footnotePanel,
    study,
    navigation,
    attribution
  );
  root.replaceChildren(section);

  let announcementTimer = null;
  let scrolledToRoute = false;

  function prefersReducedMotion() {
    return document.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  }

  function applyPreferenceState() {
    section.className =
      `quran-reader quran-arab-${state.preferences.arabSize} ` +
      `quran-trans-${state.preferences.transSize} quran-mode-${state.preferences.mode}`;
    for (const stepper of steppers) {
      const index = stepper.sizes.indexOf(state.preferences[stepper.sizeKey]);
      stepper.value.textContent = state.preferences[stepper.sizeKey];
      stepper.decrease.disabled = index <= 0;
      stepper.increase.disabled = index >= stepper.sizes.length - 1;
    }
    for (const button of modeButtons) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.mode === state.preferences.mode)
      );
    }
    translationToggle.setAttribute(
      "aria-checked",
      String(state.preferences.showTranslation)
    );
    translationToggle.setAttribute(
      "aria-pressed",
      String(state.preferences.showTranslation)
    );
    translationSwitchLabel.textContent = translate(
      state.preferences.showTranslation
        ? "quran.settings.hideTranslation"
        : "quran.settings.showTranslation"
    );
    settingsSummary.textContent =
      `${translate(`quran.mode.${state.preferences.mode}`)} · ${state.preferences.arabSize}`;
  }

  function updatePreference(key, value) {
    const previous = state.preferences;
    const next = changeReaderPreference(previous, key, value);
    if (next === previous || JSON.stringify(next) === JSON.stringify(previous)) {
      return;
    }
    state.preferences = next;
    applyPreferenceState();
    if (previous.mode !== next.mode ||
        previous.showTranslation !== next.showTranslation) {
      renderVerses();
    }
    onSettingsChange({ ...next });
  }

  function setAnnouncement(message) {
    announcement.textContent = message;
    if (announcementTimer !== null) {
      globalThis.clearTimeout?.(announcementTimer);
    }
    announcementTimer = globalThis.setTimeout?.(() => {
      announcement.textContent = "";
      announcementTimer = null;
    }, 4_000) ?? null;
  }

  function setStudyTab(tab) {
    if (!STUDY_TABS.includes(tab)) return;
    state.study.tab = tab;
    for (const button of studyTabButtons) {
      const active = button.dataset.tab === tab;
      button.setAttribute("aria-selected", String(active));
      button.classList?.toggle?.("is-active", active);
    }
    for (const panel of [studyAyatPanel, studyTafsirPanel, studyNotePanel]) {
      panel.hidden = panel.dataset.panel !== tab;
    }
  }

  function currentStudyVerse() {
    if (!state.study.verseKey) return null;
    return state.verses.find((verse) => verse.key === state.study.verseKey) || null;
  }

  function renderStudy() {
    const verse = currentStudyVerse();
    if (!verse) {
      study.hidden = true;
      return;
    }
    studyTitle.textContent = translate("quran.study.titleFor", { verseKey: verse.key });
    studyReference.textContent = `${chapter?.name_latin ?? ""} ${verse.key}`.trim();
    studyArabic.textContent = verse.arabic;
    studyTranslations.replaceChildren();
    for (const translation of verse.translations) {
      const block = createElement(
        document,
        "p",
        "quran-study-translation",
        translation.text
      );
      block.setAttribute("dir", "ltr");
      block.setAttribute("translate", "no");
      studyTranslations.append(block);
    }
    studySource.textContent = translate("quran.study.source");
    noteInput.value = state.notes[verse.key] ?? "";
    noteStatus.textContent = "";
    const index = state.verses.findIndex((item) => item.key === verse.key);
    studyPrevious.disabled = index <= 0;
    studyNext.disabled = index < 0 || index >= state.verses.length - 1;
    setStudyTab(state.study.tab);
  }

  function openStudy(verse, tab = "ayat") {
    if (!verse) return;
    state.study.verseKey = verse.key;
    state.study.tab = STUDY_TABS.includes(tab) ? tab : "ayat";
    renderStudy();
    studyTrigger = document.activeElement ?? null;
    study.hidden = false;
    studyClose.focus?.();
  }

  function stepStudy(direction) {
    const verse = currentStudyVerse();
    if (!verse) return;
    const index = state.verses.findIndex((item) => item.key === verse.key);
    const target = state.verses[index + direction];
    if (target) {
      state.study.verseKey = target.key;
      renderStudy();
    }
  }

  function renderVerses() {
    list.replaceChildren();
    const pageStart = (state.pageIndex - 1) * QURAN_PAGE_SIZE;
    const pageVerses = state.verses.slice(pageStart, pageStart + QURAN_PAGE_SIZE);
    for (const verse of pageVerses) {
      list.append(makeAyahBlock(document, verse, state.preferences, {
        translate,
        showTranslationSource: true,
        isBookmarked: state.bookmarkedKeys.has(verse.key),
        isPinned: state.pinnedKeys.has(verse.key),
        hasNote: Boolean(state.notes[verse.key]),
        onToggleBookmark,
        onTogglePin,
        onOpenStudy: openStudy,
        onCopy,
        onShare,
        onFootnote(footnote) {
          state.footnote = footnote;
          footnoteText.textContent = footnote.text || translate("quran.footnote.missing");
          footnotePanel.hidden = false;
          footnoteClose.focus?.();
        }
      }));
    }

    statusBox.textContent = status === "loading"
      ? translate("quran.reader.loading")
      : status === "error"
        ? error?.code === "QURAN_UNAVAILABLE"
          ? translate("quran.unavailable")
          : translate("quran.reader.error")
        : "";
    moreButton.hidden = !state.hasMore || status === "loading";
    moreButton.hidden = true;
    retryButton.hidden = status !== "error";
    statusBox.hidden = !statusBox.textContent;

    const loadedPageCount = Math.max(
      1,
      Math.ceil(state.verses.length / QURAN_PAGE_SIZE)
    );
    pageStatus.textContent = translate("quran.reader.pageStatus", {
      page: formatNumber(state.pageIndex),
      total: formatNumber(
        state.hasMore ? loadedPageCount + 1 : loadedPageCount
      )
    });
    pagePrevious.disabled = state.pageIndex <= 1;
    pageNext.disabled =
      state.pageIndex >= loadedPageCount && !state.hasMore;
    pageNav.hidden =
      state.verses.length <= QURAN_PAGE_SIZE && !state.hasMore;

    if (Number.isInteger(routeAyah) && !scrolledToRoute) {
      const target = list.querySelector?.(`#quran-ayah-${chapter?.id}-${routeAyah}`);
      if (target) {
        scrolledToRoute = true;
        target.classList?.add?.("is-target");
        target.scrollIntoView?.({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    }
  }

  async function goToReaderPage(direction) {
    if (direction < 0 && state.pageIndex > 1) {
      state.pageIndex -= 1;
      renderVerses();
      content.scrollIntoView?.({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      return;
    }
    if (direction > 0) {
      const loadedPageCount = Math.ceil(state.verses.length / QURAN_PAGE_SIZE);
      if (state.pageIndex >= loadedPageCount && state.hasMore) {
        pageNext.disabled = true;
        try {
          await onLoadMore();
        } finally {
          pageNext.disabled = false;
        }
      }
      const nextLoadedCount = Math.max(
        1,
        Math.ceil(state.verses.length / QURAN_PAGE_SIZE)
      );
      if (state.pageIndex < nextLoadedCount) {
        state.pageIndex += 1;
        renderVerses();
        content.scrollIntoView?.({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    }
  }

  pagePrevious.addEventListener("click", () => void goToReaderPage(-1));
  pageNext.addEventListener("click", () => void goToReaderPage(1));

  let touchStartX = null;
  content.addEventListener("touchstart", (event) => {
    touchStartX = event.touches?.[0]?.clientX ?? null;
  }, { passive: true });
  content.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const endX = event.changedTouches?.[0]?.clientX;
    if (!Number.isFinite(endX)) {
      touchStartX = null;
      return;
    }
    const delta = endX - touchStartX;
    touchStartX = null;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) void goToReaderPage(1);
    if (delta > 0) void goToReaderPage(-1);
  }, { passive: true });

  settingsButton.addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden;
    settingsButton.setAttribute("aria-expanded", String(!settingsPanel.hidden));
    settingsLabel.textContent = translate(
      settingsPanel.hidden ? "quran.settings.open" : "quran.settings.close"
    );
  });
  settingsPanel.addEventListener("keydown", (event) => {
    if (event?.key !== "Escape") return;
    event.preventDefault?.();
    settingsPanel.hidden = true;
    settingsButton.setAttribute("aria-expanded", "false");
    settingsLabel.textContent = translate("quran.settings.open");
  });

  const priorSurah = chapter?.id > 1 ? chapter.id - 1 : null;
  const nextSurah = chapter?.id < 114 ? chapter.id + 1 : null;
  if (priorSurah) {
    previous.setAttribute("href", `/quran/surah/${priorSurah}`);
  } else {
    previous.hidden = true;
  }
  if (nextSurah) {
    next.setAttribute("href", `/quran/surah/${nextSurah}`);
  } else {
    next.hidden = true;
  }

  jumpInput.addEventListener("change", () => {
    const ayah = Number(jumpInput.value);
    if (Number.isInteger(ayah) && ayah >= 1 &&
        ayah <= (chapter?.verses_count ?? MAX_AYAH_COUNT)) {
      const view = document.defaultView;
      if (view?.location) view.location.href = `/quran/surah/${chapter.id}/${ayah}`;
    }
  });

  if (basmalah) {
    const basmalahLine = createElement(document, "p", "quran-basmalah", basmalah);
    basmalahLine.setAttribute("lang", "ar");
    basmalahLine.setAttribute("dir", "rtl");
    basmalahLine.setAttribute("translate", "no");
    content.insertBefore?.(basmalahLine, list);
  }

  applyPreferenceState();
  renderVerses();
  setStudyTab("ayat");

  if (typeof IntersectionObserver === "function" && list.children?.length) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const verseKey = entry.target?.getAttribute?.("data-verse-key");
        const [, ayahText] = String(verseKey || "").split(":");
        if (Number.isInteger(Number(ayahText))) {
          onVisibleVerse({ surah: chapter.id, ayah: Number(ayahText) });
        }
      }
    }, { rootMargin: "-40% 0px -55% 0px" });
    for (const child of list.children) {
      observer.observe?.(child);
    }
    section.quranObserver = observer;
  }

  return {
    element: section,
    announce: setAnnouncement,
    openStudy,
    refresh(next = {}) {
      if (next.chapter) chapter = next.chapter;
      if (Array.isArray(next.verses)) state.verses = next.verses.slice();
      if (next.preferences) {
        state.preferences = getReaderPreferences(next.preferences);
      }
      if (next.hasMore !== undefined) state.hasMore = Boolean(next.hasMore);
      if (next.status !== undefined) status = next.status;
      if (next.error !== undefined) error = next.error;
      if (next.bookmarkedKeys !== undefined) state.bookmarkedKeys = new Set(next.bookmarkedKeys);
      if (next.pinnedKeys !== undefined) state.pinnedKeys = new Set(next.pinnedKeys);
      if (next.notes !== undefined) state.notes = { ...next.notes };
      applyPreferenceState();
      renderVerses();
      if (state.study.verseKey) renderStudy();
    },
    appendVerses(nextVerses, nextHasMore) {
      state.verses = mergeVersePages(state.verses, nextVerses);
      if (nextHasMore !== undefined) state.hasMore = Boolean(nextHasMore);
      renderVerses();
    },
    getState() {
      return {
        preferences: { ...state.preferences },
        verses: state.verses.slice(),
        chapter
      };
    },
    destroy() {
      if (announcementTimer !== null) {
        globalThis.clearTimeout?.(announcementTimer);
        announcementTimer = null;
      }
      section.quranObserver?.disconnect?.();
    }
  };
}
