import {
  MUSHAF_PAGE_COUNT,
  clampMushafPage,
  getMushafJuzPage,
  getMushafSurahPage,
  getMushafPageRefs
} from "./mushafPage.js";

function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

let mushafPagesCache = null;
async function fetchMushafPagesData() {
  if (mushafPagesCache) return mushafPagesCache;
  try {
    const res = await fetch("/data/quran/v1/mushaf-pages.json");
    if (res.ok) {
      mushafPagesCache = await res.json();
      return mushafPagesCache;
    }
  } catch {}
  return null;
}

function padPage(page) {
  return String(page).padStart(3, "0");
}

function getPageImageUrl(page) {
  return `https://android.quran.com/data/width_1024/page${padPage(page)}.png`;
}

const preloadedPages = new Set();
function preloadPage(page) {
  if (page < 1 || page > MUSHAF_PAGE_COUNT || preloadedPages.has(page)) return;
  preloadedPages.add(page);
  const img = new Image();
  img.decoding = "async";
  img.src = getPageImageUrl(page);
}

export function mountQuranMushaf({
  root,
  chapters = [],
  juzs = [],
  page = 1,
  data,
  translate = (key) => key,
  formatNumber = (value) => String(value),
  onPageChange = () => {},
  onNavigate = null
} = {}) {
  if (!root?.ownerDocument || !data) {
    throw new TypeError("Pembaca mushaf Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const urlPage = Number(
    document.defaultView?.location?.search
      ? new URLSearchParams(document.defaultView.location.search).get("page")
      : null
  );
  let currentPage = clampMushafPage(
    Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : page
  );
  try {
    globalThis.localStorage?.setItem("quranViewMode", "MUSHAF");
  } catch {}
  const verseCache = new Map();
  let destroyed = false;
  let renderFrame = null;
  let slideToken = 0;
  let keydownListener = null;
  let pagesMetadata = null;

  // Load 604 pages metadata in background
  void fetchMushafPagesData().then((metaList) => {
    if (metaList && !destroyed) {
      pagesMetadata = metaList;
      updateHeaderMetadata(currentPage);
    }
  });

  const section = createElement(document, "section", "quran-mushaf");

  // Top header
  const header = createElement(document, "header", "quran-mushaf-header");
  const title = createElement(document, "h1", "quran-mushaf-title", translate("quran.mushaf.title"));
  const status = createElement(document, "p", "quran-mushaf-status");
  header.append(title, status);

  // Top toolbar
  const toolbar = createElement(document, "div", "quran-mushaf-toolbar");
  const back = createElement(document, "a", "quran-mushaf-back quran-btn quran-btn-ghost");
  back.setAttribute("href", "/quran");
  back.append(createElement(document, "span", "quran-mushaf-back-icon", "← "));
  back.append(createElement(document, "span", "quran-btn-label", translate("quran.reader.back")));
  if (typeof onNavigate === "function") {
    back.addEventListener("click", (e) => {
      e.preventDefault();
      onNavigate("/quran");
    });
  }

  const textMode = createElement(
    document,
    "a",
    "quran-mushaf-text-mode quran-mode-button quran-btn quran-btn-primary",
    translate("quran.mode.verse")
  );
  textMode.setAttribute("href", "/quran/surah/1");
  textMode.setAttribute("aria-label", translate("quran.mode.verse"));
  textMode.setAttribute("title", translate("quran.mode.verse"));
  textMode.addEventListener("click", (event) => {
    try {
      globalThis.localStorage?.setItem("quranViewMode", "TEXT");
    } catch {}
  });

  const controls = createElement(document, "div", "quran-mushaf-controls");
  controls.dataset.mode = "page";
  const controlTabs = createElement(document, "div", "quran-mushaf-tabs");
  controlTabs.setAttribute("role", "tablist");
  controlTabs.setAttribute("aria-label", translate("quran.mushaf.title"));
  const controlModes = [
    ["surah", translate("quran.mushaf.surah")],
    ["juz", translate("quran.mushaf.juz")],
    ["page", translate("quran.mushaf.page")]
  ];
  const controlTabButtons = new Map();
  for (const [mode, label] of controlModes) {
    const tab = createElement(document, "button", "quran-mushaf-tab", label);
    tab.id = `quran-mushaf-${mode}-tab`;
    tab.type = "button";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", mode === "page" ? "true" : "false");
    tab.setAttribute("aria-controls", `quran-mushaf-${mode}-control`);
    tab.tabIndex = mode === "page" ? 0 : -1;
    tab.addEventListener("click", () => {
      controls.dataset.mode = mode;
      for (const [tabMode, tabButton] of controlTabButtons) {
        const selected = tabMode === mode;
        tabButton.setAttribute("aria-selected", String(selected));
        tabButton.tabIndex = selected ? 0 : -1;
      }
    });
    tab.addEventListener("keydown", (event) => {
      const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!direction) return;
      event.preventDefault();
      const tabs = [...controlTabButtons.values()];
      const nextIndex = (tabs.indexOf(tab) + direction + tabs.length) % tabs.length;
      tabs[nextIndex].focus();
      tabs[nextIndex].click();
    });
    controlTabButtons.set(mode, tab);
    controlTabs.append(tab);
  }

  // Page input
  const pageGroup = createElement(document, "div", "quran-mushaf-jump");
  pageGroup.id = "quran-mushaf-page-control";
  pageGroup.dataset.controlMode = "page";
  pageGroup.setAttribute("role", "tabpanel");
  pageGroup.setAttribute("aria-labelledby", "quran-mushaf-page-tab");
  const pageInput = createElement(document, "input", "quran-mushaf-page-input");
  pageInput.id = "quran-mushaf-page-input";
  pageInput.type = "number";
  pageInput.min = "1";
  pageInput.max = String(MUSHAF_PAGE_COUNT);
  pageInput.inputMode = "numeric";
  pageInput.value = String(currentPage);
  pageInput.setAttribute("aria-label", translate("quran.mushaf.page"));
  const pageLabel = createElement(document, "label", "", translate("quran.mushaf.page"));
  pageLabel.setAttribute("for", pageInput.id);
  const pageControl = createElement(document, "div", "quran-mushaf-page-control");
  const pagePrevious = createElement(document, "button", "quran-mushaf-page-step");
  pagePrevious.type = "button";
  pagePrevious.setAttribute("aria-label", translate("quran.reader.pagePrevious"));
  pagePrevious.setAttribute("title", translate("quran.reader.pagePrevious"));
  pagePrevious.textContent = "−";
  const pageNext = createElement(document, "button", "quran-mushaf-page-step");
  pageNext.type = "button";
  pageNext.setAttribute("aria-label", translate("quran.reader.pageNext"));
  pageNext.setAttribute("title", translate("quran.reader.pageNext"));
  pageNext.textContent = "+";
  pageControl.append(pagePrevious, pageInput, pageNext);
  pageGroup.append(pageLabel, pageControl);

  // Surah select
  const surahGroup = createElement(document, "div", "quran-mushaf-jump");
  surahGroup.id = "quran-mushaf-surah-control";
  surahGroup.dataset.controlMode = "surah";
  surahGroup.setAttribute("role", "tabpanel");
  surahGroup.setAttribute("aria-labelledby", "quran-mushaf-surah-tab");
  const surahSelect = createElement(document, "select", "quran-mushaf-select");
  surahSelect.id = "quran-mushaf-surah-select";
  surahSelect.setAttribute("aria-label", translate("quran.mushaf.surah"));
  const surahLabel = createElement(document, "label", "", translate("quran.mushaf.surah"));
  surahLabel.setAttribute("for", surahSelect.id);
  const isArabicLocale = document.documentElement?.lang === "ar" || document.documentElement?.getAttribute("dir") === "rtl";
  for (const chapter of chapters) {
    const chapterName = isArabicLocale
      ? (chapter.name_arabic ?? chapter.name_latin ?? "")
      : (chapter.name_latin ?? chapter.name_arabic ?? "");
    const option = createElement(
      document,
      "option",
      "",
      `${formatNumber(chapter.id)}. ${chapterName}`
    );
    option.value = String(chapter.id);
    surahSelect.append(option);
  }
  surahGroup.append(surahLabel, surahSelect);

  // Juz select
  const juzGroup = createElement(document, "div", "quran-mushaf-jump");
  juzGroup.id = "quran-mushaf-juz-control";
  juzGroup.dataset.controlMode = "juz";
  juzGroup.setAttribute("role", "tabpanel");
  juzGroup.setAttribute("aria-labelledby", "quran-mushaf-juz-tab");
  const juzSelect = createElement(document, "select", "quran-mushaf-select");
  juzSelect.id = "quran-mushaf-juz-select";
  juzSelect.setAttribute("aria-label", translate("quran.mushaf.juz"));
  const juzLabel = createElement(document, "label", "", translate("quran.mushaf.juz"));
  juzLabel.setAttribute("for", juzSelect.id);
  for (let juz = 1; juz <= 30; juz += 1) {
    const option = createElement(document, "option", "", `${formatNumber(juz)}`);
    option.value = String(juz);
    juzSelect.append(option);
  }
  juzGroup.append(juzLabel, juzSelect);
  controls.append(controlTabs, pageGroup, surahGroup, juzGroup);
  toolbar.append(back, textMode, controls);

  // Mushaf stage & viewer (book-like authentic container)
  const stage = createElement(document, "div", "quran-mushaf-stage");

  // Hotspot navigation click zones (Left = Previous page, Right = Next page per Section 6)
  const navLeft = createElement(document, "button", "quran-mushaf-zone quran-mushaf-zone-left");
  navLeft.type = "button";
  navLeft.setAttribute("aria-label", translate("quran.reader.pagePrevious"));
  navLeft.setAttribute("title", translate("quran.reader.pagePrevious"));
  navLeft.innerHTML = '<span class="quran-mushaf-zone-icon" aria-hidden="true">‹</span>';

  const navRight = createElement(document, "button", "quran-mushaf-zone quran-mushaf-zone-right");
  navRight.type = "button";
  navRight.setAttribute("aria-label", translate("quran.reader.pageNext"));
  navRight.setAttribute("title", translate("quran.reader.pageNext"));
  navRight.innerHTML = '<span class="quran-mushaf-zone-icon" aria-hidden="true">›</span>';

  // The Mushaf sheet (matches the video frame layout)
  const sheet = createElement(document, "article", "quran-mushaf-sheet");

  // Top header inside the sheet: Surah Name | Juz & Hizb info
  const sheetHeader = createElement(document, "div", "quran-mushaf-sheet-header");
  const sheetSurah = createElement(document, "span", "quran-mushaf-sheet-surah", "");
  const sheetJuz = createElement(document, "span", "quran-mushaf-sheet-juz", "");
  sheetHeader.append(sheetSurah, sheetJuz);

  // Image container
  const imgWrapper = createElement(document, "div", "quran-mushaf-img-wrapper");
  const img = createElement(document, "img", "quran-mushaf-page-img");
  img.alt = `Mushaf Al-Qur'an Halaman ${currentPage}`;
  img.loading = "eager";
  img.decoding = "async";

  // Fallback verse list if image fails
  const fallbackList = createElement(document, "div", "quran-mushaf-fallback-verses");
  fallbackList.setAttribute("dir", "rtl");
  fallbackList.hidden = true;

  // Loading spinner indicator
  const sheetLoader = createElement(document, "div", "quran-mushaf-sheet-loader");
  sheetLoader.innerHTML = '<span class="quran-mushaf-spinner" aria-hidden="true"></span>';

  imgWrapper.append(img, fallbackList, sheetLoader);

  // Bottom footer inside sheet: Page number
  const sheetFooter = createElement(document, "div", "quran-mushaf-sheet-footer");
  const sheetPageNum = createElement(document, "span", "quran-mushaf-sheet-page-num", String(currentPage));
  sheetFooter.append(sheetPageNum);

  sheet.append(sheetHeader, imgWrapper, sheetFooter);
  stage.append(navLeft, sheet, navRight);

  // Bottom Pager controls (never overflows on mobile)
  const pager = createElement(document, "nav", "quran-mushaf-pager");
  const previous = createElement(
    document,
    "button",
    "quran-mushaf-previous quran-btn quran-btn-secondary"
  );
  previous.type = "button";
  previous.setAttribute("aria-label", translate("quran.reader.pagePrevious"));
  previous.setAttribute("title", translate("quran.reader.pagePrevious"));
  previous.innerHTML = `<span class="quran-btn-arrow" aria-hidden="true">←</span> <span class="quran-btn-text">${translate("quran.reader.pagePrevious")}</span>`;

  const indicator = createElement(document, "span", "quran-mushaf-indicator");

  const next = createElement(
    document,
    "button",
    "quran-mushaf-next quran-btn quran-btn-primary"
  );
  next.type = "button";
  next.setAttribute("aria-label", translate("quran.reader.pageNext"));
  next.setAttribute("title", translate("quran.reader.pageNext"));
  next.innerHTML = `<span class="quran-btn-text">${translate("quran.reader.pageNext")}</span> <span class="quran-btn-arrow" aria-hidden="true">→</span>`;
  pager.append(previous, indicator, next);

  section.append(header, toolbar, stage, pager);
  root.replaceChildren(section);

  function getSurahAndJuzForPage(pageNumber) {
    let base = null;
    if (pagesMetadata && pagesMetadata[pageNumber - 1]) {
      base = pagesMetadata[pageNumber - 1];
    } else {
      let currentSurah = 1;
      for (let s = 1; s <= 114; s++) {
        const startP = getMushafSurahPage(chapters, s);
        if (startP <= pageNumber) currentSurah = s;
        else break;
      }
      base = {
        surah: currentSurah,
        juz: Math.min(30, Math.floor((pageNumber - 1) / 20) + 1),
        hizb: Math.min(60, Math.floor((pageNumber - 1) / 10) + 1),
        totalVerses: 0
      };
    }
    const ch = chapters.find((c) => c.id === base.surah);
    const surahLabel = translate("quran.mushaf.surah");
    const isArabic = document.documentElement?.lang === "ar" || document.documentElement?.getAttribute("dir") === "rtl";
    const namePart = isArabic
      ? (ch?.name_arabic || ch?.name_latin || "")
      : (ch?.name_latin || ch?.name_arabic || "");
    const surahName = ch
      ? `${surahLabel} ${namePart}`
      : `${surahLabel} ${formatNumber(base.surah)}`;
    return {
      ...base,
      surahName,
      totalVerses: ch?.verses_count || base.totalVerses || 0
    };
  }

  function updateHeaderMetadata(pageNumber) {
    const meta = getSurahAndJuzForPage(pageNumber);
    sheetSurah.textContent = meta.surahName;
    const juzText = `${translate("quran.mushaf.juz")} ${formatNumber(meta.juz)}`;
    const hizbLabel = translate("quran.mushaf.hizb");
    const hizbText = meta.hizb ? ` • ${hizbLabel} ${formatNumber(meta.hizb)}` : "";
    const ayatText = meta.totalVerses ? ` • ${translate("quran.verses", { count: meta.totalVerses })}` : "";
    sheetJuz.textContent = `${juzText}${hizbText}${ayatText}`;
    sheetPageNum.textContent = formatNumber(pageNumber);
    if (typeof textMode?.setAttribute === "function") {
      textMode.setAttribute("href", `/quran/surah/${meta.surah}`);
    }

    if (surahSelect.value !== String(meta.surah)) {
      surahSelect.value = String(meta.surah);
    }
    if (juzSelect.value !== String(meta.juz)) {
      juzSelect.value = String(meta.juz);
    }
  }

  async function loadVerse(surah, ayah) {
    const p = Math.floor((ayah - 1) / 20) + 1;
    const cacheKey = `${surah}:${p}`;
    if (!verseCache.has(cacheKey)) {
      verseCache.set(cacheKey, data.loadVersePage(surah, p).catch((err) => {
        verseCache.delete(cacheKey);
        throw err;
      }));
    }
    const verses = await verseCache.get(cacheKey);
    return verses.find((v) => v.chapterId === surah && v.ayah === ayah) ?? null;
  }

  async function renderFallbackText(pageNumber) {
    fallbackList.hidden = false;
    img.hidden = true;
    fallbackList.replaceChildren(
      createElement(document, "p", "quran-mushaf-loading", translate("quran.mushaf.loading"))
    );
    const refs = getMushafPageRefs(pageNumber, chapters, pagesMetadata);
    if (!refs.length) {
      fallbackList.replaceChildren(
        createElement(document, "p", "quran-mushaf-empty", translate("quran.mushaf.empty"))
      );
      return;
    }
    try {
      const verseResults = await Promise.all(refs.map((r) => loadVerse(r.surah, r.ayah)));
      if (destroyed || currentPage !== pageNumber) return;
      fallbackList.replaceChildren();
      for (const verse of verseResults) {
        if (!verse) continue;
        const block = createElement(document, "div", "quran-mushaf-verse");
        const arabic = createElement(document, "p", "quran-mushaf-arabic", verse.arabic);
        arabic.setAttribute("lang", "ar");
        arabic.setAttribute("dir", "rtl");
        const meta = createElement(document, "span", "quran-mushaf-ayah-meta", `${formatNumber(verse.ayah)}`);
        block.append(arabic, meta);
        fallbackList.append(block);
      }
    } catch {
      if (destroyed) return;
      fallbackList.replaceChildren(
        createElement(document, "p", "quran-mushaf-empty", translate("quran.mushaf.error"))
      );
    }
  }

  function prefetchNearby(nextPage) {
    // Preload next and previous images
    preloadPage(nextPage + 1);
    preloadPage(nextPage + 2);
    preloadPage(nextPage - 1);

    // Also prefetch fallback text in background during idle
    const schedule = globalThis.requestIdleCallback?.bind(globalThis) ??
      ((cb) => globalThis.setTimeout(cb, 100));
    schedule(() => {
      if (destroyed) return;
      for (const candidate of [nextPage + 1, nextPage - 1]) {
        if (candidate < 1 || candidate > MUSHAF_PAGE_COUNT) continue;
        const refs = getMushafPageRefs(candidate, chapters, pagesMetadata);
        for (const ref of refs.slice(0, 10)) {
          void loadVerse(ref.surah, ref.ayah).catch(() => {});
        }
      }
    });
  }

  function renderPage(nextPage, direction = 0) {
    currentPage = clampMushafPage(nextPage);
    pageInput.value = String(currentPage);
    pagePrevious.disabled = currentPage <= 1;
    pageNext.disabled = currentPage >= MUSHAF_PAGE_COUNT;
    previous.disabled = currentPage <= 1;
    next.disabled = currentPage >= MUSHAF_PAGE_COUNT;
    navLeft.disabled = currentPage <= 1;
    navRight.disabled = currentPage >= MUSHAF_PAGE_COUNT;

    indicator.textContent = translate("quran.mushaf.indicator", {
      page: formatNumber(currentPage),
      total: formatNumber(MUSHAF_PAGE_COUNT)
    });
    status.textContent = indicator.textContent;
    onPageChange(currentPage);

    document.defaultView?.history?.replaceState?.(
      null,
      "",
      `/quran/mushaf?page=${currentPage}`
    );

    updateHeaderMetadata(currentPage);

    // Image loading with smooth transition
    fallbackList.hidden = true;
    img.hidden = false;

    // Apply directional animation class if direction specified
    if (direction !== 0) {
      const token = ++slideToken;
      sheet.classList.remove("is-sliding-next", "is-sliding-prev");
      void sheet.offsetWidth; // force reflow
      sheet.classList.add(direction > 0 ? "is-sliding-next" : "is-sliding-prev");
      window.setTimeout(() => {
        if (token !== slideToken) return;
        sheet.classList.remove("is-sliding-next", "is-sliding-prev");
        if (touchStartX === null && !isDragging) {
          sheet.style.transition = "";
          sheet.style.transform = "";
          sheet.style.opacity = "";
        }
      }, 280);
    }

    const targetSrc = getPageImageUrl(currentPage);
    img.onload = () => {
      sheetLoader.hidden = true;
    };
    img.onerror = () => {
      sheetLoader.hidden = true;
      void renderFallbackText(currentPage);
    };
    img.src = targetSrc;
    img.alt = `${translate("quran.mushaf.page")} ${formatNumber(currentPage)}`;

    // If already cached/loaded, avoid spinner flicker for instant page turns
    if (img.complete && img.naturalWidth > 0) {
      sheetLoader.hidden = true;
    } else {
      sheetLoader.hidden = false;
    }

    prefetchNearby(currentPage);
  }

  function queueRender(nextPage, direction = 0) {
    if (renderFrame !== null) globalThis.cancelAnimationFrame?.(renderFrame);
    renderFrame = globalThis.requestAnimationFrame?.(() => {
      renderFrame = null;
      renderPage(nextPage, direction);
    }) ?? null;
    if (renderFrame === null) renderPage(nextPage, direction);
  }

  // Navigation handlers
  // Note: in RTL Mushaf, Next page is to the LEFT (scroll ke kiri)
  function goNext() {
    if (currentPage < MUSHAF_PAGE_COUNT) queueRender(currentPage + 1, 1);
  }
  function goPrev() {
    if (currentPage > 1) queueRender(currentPage - 1, -1);
  }

  previous.addEventListener("click", goPrev);
  next.addEventListener("click", goNext);
  navLeft.addEventListener("click", goPrev);
  navRight.addEventListener("click", goNext);
  pagePrevious.addEventListener("click", goPrev);
  pageNext.addEventListener("click", goNext);

  pageInput.addEventListener("change", () => {
    const val = Number(pageInput.value);
    if (Number.isInteger(val)) queueRender(val, val > currentPage ? 1 : -1);
  });
  surahSelect.addEventListener("change", () => {
    const p = getMushafSurahPage(chapters, surahSelect.value);
    queueRender(p, p > currentPage ? 1 : -1);
  });
  juzSelect.addEventListener("change", () => {
    const p = getMushafJuzPage(juzSelect.value);
    queueRender(p, p > currentPage ? 1 : -1);
  });

  // Touch Swipe Gesture per Section 6:
  // Swipe ke kiri (←)  : Kembali ke halaman sebelumnya (goPrev / direction -1)
  // Swipe ke kanan (→) : Membuka halaman berikutnya (goNext / direction 1)
  let touchStartX = null;
  let touchStartY = null;
  let touchStartTime = 0;
  let isDragging = false;

  sheet.addEventListener("touchstart", (event) => {
    if (event.touches?.length !== 1) return;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
    touchStartTime = Date.now();
    isDragging = false;
    sheet.style.transition = "none";
  }, { passive: true });

  sheet.addEventListener("touchmove", (event) => {
    if (touchStartX === null || event.touches?.length !== 1) return;
    const currentX = event.touches[0].clientX;
    const currentY = event.touches[0].clientY;
    const deltaX = currentX - touchStartX;
    const deltaY = currentY - touchStartY;

    if (!isDragging && Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 8) {
      isDragging = true;
    }

    if (isDragging) {
      // 1:1 real-time finger tracking
      // Resistance at edges (page 1 swipe-left and 604 swipe-right)
      let dragOffset = deltaX;
      if ((currentPage === 1 && deltaX < 0) || (currentPage === MUSHAF_PAGE_COUNT && deltaX > 0)) {
        dragOffset = deltaX * 0.25;
      }
      sheet.style.transform = `translate3d(${dragOffset}px, 0, 0)`;
    }
  }, { passive: true });

  function prefersReducedMotion() {
    return Boolean(
      document.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );
  }

  function commitPageTurn(direction, deltaX) {
    const nextPage = direction > 0 ? currentPage + 1 : currentPage - 1;
    if (nextPage < 1 || nextPage > MUSHAF_PAGE_COUNT) {
      sheet.style.transition = "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)";
      sheet.style.transform = "";
      sheet.style.opacity = "";
      return;
    }

    if (prefersReducedMotion()) {
      sheet.style.transition = "none";
      sheet.style.transform = "";
      sheet.style.opacity = "";
      renderPage(nextPage, direction);
      return;
    }

    // Continue the gesture in the swipe direction:
    // deltaX < 0 (left swipe, prev page): exit to the left
    // deltaX > 0 (right swipe, next page): exit to the right
    const exitOffset = deltaX + (direction > 0 ? 28 : -28);
    sheet.style.transition =
      "transform 0.11s cubic-bezier(0.4, 0, 1, 1), opacity 0.11s linear";
    sheet.style.transform = `translate3d(${exitOffset}px, 0, 0)`;
    sheet.style.opacity = "0";

    window.setTimeout(() => {
      if (destroyed) return;
      sheet.style.transition = "none";
      sheet.style.transform = "";
      sheet.style.opacity = "";
      renderPage(nextPage, direction);
    }, 110);
  }

  sheet.addEventListener("touchend", (event) => {
    if (touchStartX === null) return;
    const endX = event.changedTouches?.[0]?.clientX ?? touchStartX;
    const deltaX = endX - touchStartX;
    const elapsed = Date.now() - touchStartTime;
    touchStartX = null;
    touchStartY = null;

    if (!isDragging && Math.abs(deltaX) < 10) {
      sheet.style.transition = "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)";
      sheet.style.transform = "";
      sheet.style.opacity = "";
      return;
    }
    isDragging = false;

    // Per Section 6:
    // Swipe ke kiri (negative deltaX) -> Kembali ke halaman sebelumnya (-1)
    // Swipe ke kanan (positive deltaX) -> Membuka halaman berikutnya (+1)
    const velocity = Math.abs(deltaX) / (elapsed || 1);
    const threshold = velocity > 0.45 ? 25 : 50;

    if (deltaX < -threshold) {
      commitPageTurn(-1, deltaX);
    } else if (deltaX > threshold) {
      commitPageTurn(1, deltaX);
    } else {
      sheet.style.transition = "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)";
      sheet.style.transform = "";
      sheet.style.opacity = "";
    }
  }, { passive: true });

  sheet.addEventListener("touchcancel", () => {
    touchStartX = null;
    touchStartY = null;
    isDragging = false;
    sheet.style.transition = "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)";
    sheet.style.transform = "";
    sheet.style.opacity = "";
  }, { passive: true });

  // Horizontal wheel / trackpad swipe:
  // Scroll left (negative delta) -> Previous page
  // Scroll right (positive delta) -> Next page
  let wheelTimeout = null;
  sheet.addEventListener("wheel", (event) => {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0;
    if (Math.abs(delta) < 25) return;
    event.preventDefault();
    if (wheelTimeout) return;
    wheelTimeout = setTimeout(() => { wheelTimeout = null; }, 300);
    if (delta > 0) goNext();
    else goPrev();
  }, { passive: false });

  // Keyboard navigation per Section 6:
  // ArrowLeft = Halaman sebelumnya (goPrev)
  // ArrowRight = Halaman berikutnya (goNext)
  keydownListener = (event) => {
    if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "SELECT") {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  };
  document.defaultView?.addEventListener("keydown", keydownListener);

  // Initial render
  renderPage(currentPage);

  return {
    element: section,
    setPage(nextPage) {
      queueRender(nextPage, nextPage > currentPage ? 1 : -1);
    },
    destroy() {
      destroyed = true;
      if (renderFrame !== null) globalThis.cancelAnimationFrame?.(renderFrame);
      if (keydownListener) document.defaultView?.removeEventListener("keydown", keydownListener);
    }
  };
}
