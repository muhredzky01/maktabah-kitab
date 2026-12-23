import {
  filterBooks,
  getBookOutline,
  getDisplayTitle,
  getBookLanguageLabel,
  getOutlinePage,
  getVisibleBooks,
  getReviewedTextEdition
} from "./catalog.js";
import { catalogSubjectIds } from "./catalogTaxonomy.js";
import { createBookCover, createCatalogHeroArt } from "./catalogArtwork.js";
import {
  buildCatalogRouteUrl,
  readCatalogRouteState
} from "./catalogRouteState.js";
import { loadCatalogBooks } from "./dataLoader.js";
import {
  KITAP_MEDIA_BASE_URL,
  KITAP_THIRD_MEDIA_BASE_URL
} from "./mediaConfig.js";
import { createBookOutlineLoader } from "./outlineLoader.js";
import { createOfflinePdfStore } from "./offlinePdfStore.js";
import { createOfflinePdfSources } from "./offlinePdfSources.js";
import { bindThemeToggle } from "./themeToggle.js";
import { createReadingHistoryStore } from "./readingHistory.js";
import {
  importLegacySavedItems,
  listSavedItems,
  setSavedItem
} from "./savedItems.js";
import { resolveSavedItemPresentation } from "./savedItemCatalog.js";
import {
  applyLocale,
  applyTranslations,
  formatNumber,
  getLocale,
  setLocale,
  translate
} from "./i18n.js";
import { shouldUsePdfJsReader } from "./readerPolicy.js";
import { registerOfflineShell } from "./pwa.js";
import "./style.css";
import "./redesign.css";

const icon = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.5 4.5"></path></svg>',
  grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"></rect><rect x="14" y="4" width="6" height="6" rx="1"></rect><rect x="4" y="14" width="6" height="6" rx="1"></rect><rect x="14" y="14" width="6" height="6" rx="1"></rect></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"></path><circle cx="4" cy="6" r=".7"></circle><circle cx="4" cy="12" r=".7"></circle><circle cx="4" cy="18" r=".7"></circle></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"></path></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"></path></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"></path></svg>'
};

const app = document.querySelector("#app");
const initialLocale = getLocale();
applyLocale(initialLocale);
const isQuranPath = window.location.pathname === "/quran" ||
  window.location.pathname.startsWith("/quran/");
// Scopes the modern segmented navigation and Quran controls to this module,
// so the kitab, dersler and mutaalaa pages keep their existing look.
document.documentElement.classList.toggle("quran-route", isQuranPath);
document.documentElement.classList.toggle("catalog-route", !isQuranPath);
let quranController = null;
let languages = getLanguageLabels();
const pageSize = 48;
let books = [];
let catalogStatus = "loading";
let favorites = readFavorites();
let sharedSavedItems = [];
let sharedSavedItemsAvailable = true;
let favoritesOnly = false;
let selectedSubjectId = "";
let currentView = "list";
let currentPage = 1;
let currentBook = null;
let currentOutline = [];
let currentOutlineState = "empty";
let currentOutlinePage = 1;
let currentTextEdition = null;
let currentReaderEdition = "pdf";
let currentReaderUsesPdfJs = false;
let toastTimer;
let searchRenderTimer = null;
let readingHistoryStore = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function getLanguageLabels() {
  return {
    id: translate("language.name.id"),
    ar: translate("language.name.ar"),
    en: translate("language.name.en"),
    tr: translate("language.name.tr"),
    unknown: translate("language.name.unknown")
  };
}

function readFavorites() {
  try {
    const value = JSON.parse(localStorage.getItem("maktabah-favorites") || "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch (error) {
    console.warn("Favorit tidak dapat dibaca dari penyimpanan lokal.", error);
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem("maktabah-favorites", JSON.stringify(favorites));
    return true;
  } catch (error) {
    console.error("Favorit hanya tersimpan selama tab ini terbuka.", error);
    return false;
  }
}

function announce(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3000);
}

app.innerHTML = `
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="#top" data-i18n-aria-label="site.home" aria-label="Maktabah Kitab, beranda">
        <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
        <span class="brand-name">Maktabah <b>Kitab</b></span>
      </a>
      <nav class="main-nav" data-i18n-aria-label="navigation.main" aria-label="Navigasi utama">
        <a class="nav-current" href="/index.html#katalog" aria-current="page"><svg class="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5c-2-1.4-4.6-2-8-2v14c3.4 0 6 .6 8 2 2-1.4 4.6-2 8-2V3c-3.4 0-6 .6-8 2Z"></path><path d="M12 5v14"></path></svg><span data-i18n="navigation.catalog">Katalog kitab</span></a>
        <a href="/quran"><svg class="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v18H6.5A2.5 2.5 0 0 0 4 23V5.5Z"></path><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v18h4.5A2.5 2.5 0 0 1 20 23V5.5Z"></path></svg><span data-i18n="quran.navigation">Al-Qur'an</span></a>
        <a href="/dersler.html"><svg class="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="m10 8 6 4-6 4Z"></path></svg><span data-i18n="navigation.lessons">Lessons</span></a>
        <a href="/mutaalaa.html"><svg class="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 8.5 12 4l9 4.5-9 4.5Z"></path><path d="M7 11v5c0 1.7 2.2 3 5 3s5-1.3 5-3v-5"></path></svg><span data-i18n="navigation.study">Study</span></a>
      </nav>
      <div class="header-actions">
        <label class="locale-selector" for="locale-select">
          <span class="visually-hidden" data-i18n="language.label">${translate("language.label")}</span>
          <select id="locale-select" name="locale" data-i18n-aria-label="language.label" aria-label="${translate("language.label")}">
            <option value="id">Bahasa Indonesia</option>
            <option value="tr">Türkçe</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </label>
        <button class="theme-toggle" id="theme-toggle" type="button" aria-pressed="false" aria-label="${translate("theme.action.dark")}" title="${translate("theme.action.dark")}">
          <svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.4A8.3 8.3 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z"></path></svg>
          <svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>
        </button>
        <button class="saved-toggle" id="saved-toggle" type="button" data-i18n-aria-label="saved.aria" aria-label="Tersimpan">
          ${icon.star}<span class="saved-label" data-i18n="saved.label">Tersimpan</span><span class="saved-count" id="saved-count" aria-hidden="true">0</span>
        </button>
      </div>
    </div>
  </header>

  <main id="main">
    <section class="hero" id="top" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="eyebrow"><span class="eyebrow-rule" aria-hidden="true"></span><span data-i18n="hero.eyebrow">Perpustakaan kitab digital</span></p>
        <h1 id="hero-title" data-i18n="hero.title">Temukan kitab. Lanjutkan pencarian ilmu.</h1>
        <p class="hero-description" data-i18n="hero.description">Jelajahi judul dari koleksi Maktabah, buka pratinjau PDF, dan simpan bacaan yang ingin kamu kunjungi lagi.</p>
        <div class="hero-actions">
          <a class="hero-link" href="#katalog"><span data-i18n="hero.catalog">Jelajahi katalog</span> <span aria-hidden="true">${icon.arrow}</span></a>
          <a class="hero-link hero-link-secondary" href="/dersler.html" data-i18n="hero.dersler">Jelajahi dersler</a>
        </div>
      </div>
      <aside class="hero-panel" data-i18n-aria-label="hero.stats.aria" aria-label="Ringkasan koleksi">
        <div class="hero-panel-calligraphy" aria-hidden="true" dir="rtl" lang="ar">خزانة الكتب</div>
        <div class="hero-panel-stats">
          <div class="hero-stat hero-stat--green"><strong id="hero-book-count">…</strong><span data-i18n="hero.stat.books">Kitab PDF</span></div>
          <div class="hero-stat hero-stat--sky"><strong>114</strong><span data-i18n="hero.stat.surahs">Surah</span></div>
          <div class="hero-stat hero-stat--fox"><strong>${formatNumber(catalogSubjectIds.length)}</strong><span data-i18n="hero.stat.subjects">Bidang</span></div>
        </div>
      </aside>
    </section>

    <section class="quran-entry-section" aria-labelledby="quran-entry-title">
      <a class="quran-entry-card" href="/quran">
        <span class="quran-entry-ornament" aria-hidden="true" dir="rtl" lang="ar">القرآن</span>
        <span class="quran-entry-copy">
          <strong class="quran-entry-title" id="quran-entry-title" data-i18n="quran.entry.title">Al-Qur'an</strong>
          <span class="quran-entry-description" data-i18n="quran.entry.description">Baca Al-Qur'an, terjemahan, dan telusuri surah serta juz.</span>
        </span>
        <span class="quran-entry-cta" data-i18n="quran.entry.cta">Buka Al-Qur'an</span>
      </a>
    </section>

    <section class="catalog-section" id="katalog" aria-labelledby="catalog-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow"><span class="eyebrow-rule"></span><span data-i18n="catalog.eyebrow">Ruang baca</span></p>
          <h2 id="catalog-title" data-i18n="catalog.title">Katalog kitab</h2>
        </div>
      </div>
      <section class="recent-reading" id="reading-history" aria-labelledby="reading-history-title" hidden>
        <div class="recent-reading-heading">
          <h3 id="reading-history-title" data-i18n="history.title">Terakhir dibaca</h3>
        </div>
        <ul class="recent-reading-list" id="reading-history-list"></ul>
      </section>
      <div class="catalog-layout">
        <aside class="filter-panel" data-i18n-aria-label="filter.aria" aria-label="Filter katalog">
          <div class="filter-heading">
            <h3 data-i18n="filter.explore">Jelajahi</h3>
            <button class="text-button" id="reset-filters" data-i18n="common.reset" type="button">Atur ulang</button>
          </div>
        </aside>

        <div class="catalog-content">
          <div class="search-row">
            <label class="search-box" for="search-input">
              ${icon.search}
              <span class="visually-hidden" data-i18n="search.aria">Cari judul atau bidang kitab</span>
              <input id="search-input" type="search" name="q" data-i18n-placeholder="search.placeholder" placeholder="Cari judul atau bidang…" autocomplete="off" />
              <kbd aria-hidden="true">Ctrl K</kbd>
            </label>
          </div>
          <div class="quick-filters" role="group" data-i18n-aria-label="subject.quickFilters.aria" aria-label="${translate("subject.quickFilters.aria")}">
            <span class="visually-hidden" data-i18n="filter.category">Bidang kajian</span>
            <div class="quick-filter-list" id="quick-subject-filters"></div>
          </div>
          <div class="catalog-toolbar">
            <p class="results-count" id="results-count" aria-live="polite"></p>
            <div class="toolbar-actions">
              <button class="saved-filter-toggle" id="saved-filter-toggle" type="button" data-i18n="saved.filter" aria-pressed="false">Tersimpan saja</button>
              <label class="sort-control" for="sort-filter"><span data-i18n="sort.label">Urutkan</span>
                <select id="sort-filter" name="sort">
                  <option value="title-asc" data-i18n="sort.az">Judul A–Z</option>
                  <option value="title-desc" data-i18n="sort.za">Judul Z–A</option>
                </select>
              </label>
              <div class="view-toggle" role="group" data-i18n-aria-label="view.aria" aria-label="Tampilan katalog">
                <button class="view-button" data-view="grid" type="button" data-i18n-aria-label="view.grid" aria-label="Tampilan kisi" aria-pressed="false">${icon.grid}</button>
                <button class="view-button is-active" data-view="list" type="button" data-i18n-aria-label="view.list" aria-label="Tampilan daftar" aria-pressed="true">${icon.list}</button>
              </div>
            </div>
          </div>
          <div id="book-grid" class="book-grid" aria-live="polite"></div>
          <nav class="catalog-pagination" id="catalog-pagination" data-i18n-aria-label="pagination.aria" aria-label="Halaman katalog">
            <button class="page-button" id="previous-page" data-i18n="pagination.previous" type="button">Sebelumnya</button>
            <span id="page-indicator" aria-live="polite"></span>
            <button class="page-button" id="next-page" data-i18n="pagination.next" type="button">Berikutnya</button>
          </nav>
        </div>
      </div>
    </section>
  </main>

  <div id="quran-main" class="quran-main" role="main" hidden></div>

  <footer class="site-footer">
    <a class="brand footer-brand" href="#top"><span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span><span class="brand-name">Maktabah <b>Kitab</b></span></a>
    <p data-i18n="footer.description">Katalog digital untuk menemukan dan membaca kitab.</p>
  </footer>

  <nav class="mobile-nav" data-i18n-aria-label="navigation.bottom" aria-label="Navigasi bawah">
    <a class="mobile-nav-link is-current" href="/index.html#katalog" aria-current="page">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5c-2-1.4-4.6-2-8-2v14c3.4 0 6 .6 8 2 2-1.4 4.6-2 8-2V3c-3.4 0-6 .6-8 2Z"></path><path d="M12 5v14"></path></svg>
      <span data-i18n="navigation.short.catalog">Katalog</span>
    </a>
    <a class="mobile-nav-link" href="/quran">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v18H6.5A2.5 2.5 0 0 0 4 23V5.5Z"></path><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v18h4.5A2.5 2.5 0 0 1 20 23V5.5Z"></path></svg>
      <span data-i18n="navigation.short.quran">Qur'an</span>
    </a>
    <a class="mobile-nav-link" href="/dersler.html">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="m10 8 6 4-6 4Z"></path></svg>
      <span data-i18n="navigation.short.lessons">Lessons</span>
    </a>
    <a class="mobile-nav-link" href="/mutaalaa.html">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5 12 4l9 4.5-9 4.5Z"></path><path d="M7 11v5c0 1.7 2.2 3 5 3s5-1.3 5-3v-5"></path></svg>
      <span data-i18n="navigation.short.study">Study</span>
    </a>
  </nav>

  <dialog id="reader-dialog" class="reader-dialog" aria-labelledby="reader-title">
    <div class="reader-shell">
      <header class="reader-header">
        <div class="reader-heading">
          <p class="eyebrow"><span class="eyebrow-rule"></span><span data-i18n="reader.eyebrow">Ruang baca</span></p>
          <h2 id="reader-title"></h2>
          <p class="reader-category" id="reader-category"></p>
        </div>
        <div class="reader-header-actions">
          <button class="reader-toc-toggle" id="reader-toc-toggle" type="button" data-i18n-aria-label="reader.toc.toggle" aria-expanded="false" aria-controls="reader-toc">
            ${icon.list}<span data-i18n="reader.toc.toggle">Daftar isi</span>
          </button>
          <div class="reader-edition-toggle" id="reader-edition-toggle" role="group" data-i18n-aria-label="reader.edition.aria" aria-label="Edisi bacaan" hidden>
            <button type="button" data-edition="pdf" data-i18n="reader.edition.pdf" aria-pressed="true">PDF asli</button>
            <button type="button" data-edition="text" data-i18n="reader.edition.text" aria-pressed="false">Teks tertata</button>
          </div>
          <a class="reader-original-link" id="reader-original-link" data-i18n="reader.original.open" href="#" target="_blank" rel="noopener noreferrer">Buka PDF asli</a>
          <button class="icon-button dialog-close" id="dialog-close" data-i18n-aria-label="reader.close" type="button" aria-label="Tutup ruang baca">${icon.close}</button>
        </div>
      </header>
      <div class="reader-layout" id="reader-layout">
        <aside class="reader-toc" id="reader-toc" data-i18n-aria-label="reader.toc.aria" aria-label="Daftar isi" hidden>
          <h3 data-i18n="reader.toc.title">Daftar isi</h3>
          <label class="reader-toc-search" for="reader-toc-search">
            <span class="visually-hidden" data-i18n="reader.toc.search.label">Cari daftar isi</span>
            <input id="reader-toc-search" type="search" data-i18n-placeholder="reader.toc.search.placeholder" placeholder="Cari judul…" autocomplete="off" />
          </label>
          <p class="reader-toc-empty" id="reader-toc-empty"></p>
          <ol id="reader-toc-list"></ol>
          <nav class="reader-toc-pagination" id="reader-toc-pagination" data-i18n-aria-label="reader.toc.pagination" aria-label="Halaman daftar isi">
            <button type="button" id="reader-toc-previous" data-i18n-aria-label="reader.toc.previous" aria-label="Halaman sebelumnya">‹</button>
            <span id="reader-toc-page" aria-live="polite"></span>
            <button type="button" id="reader-toc-next" data-i18n-aria-label="reader.toc.next" aria-label="Halaman berikutnya">›</button>
          </nav>
        </aside>
        <div class="reader-content">
          <div class="reader-frame-wrap" id="reader-frame-wrap">
            <iframe id="reader-frame" title="PDF asli kitab" loading="eager" referrerpolicy="strict-origin-when-cross-origin"></iframe>
            <div class="pdfjs-reader" id="reader-pdfjs" data-i18n-aria-label="reader.pdf.title" aria-label="Pembaca PDF" hidden>
              <div class="pdfjs-toolbar" role="group" data-i18n-aria-label="reader.pdf.controls" aria-label="Kontrol PDF">
                <label class="visually-hidden" for="reader-page-input" data-i18n="reader.page.number">Nomor halaman</label>
                <input id="reader-page-input" type="number" min="1" value="1" inputmode="numeric" aria-label="Nomor halaman" />
                <span class="pdfjs-page-total">/ <span class="pdfjs-page-total-value" id="reader-page-total"></span></span>
                <button class="pdfjs-control" id="reader-zoom-out" data-pdfjs-zoom-out type="button" data-i18n-aria-label="reader.zoomOut" aria-label="Perkecil">−</button>
                <button class="pdfjs-control" id="reader-zoom-in" data-pdfjs-zoom-in type="button" data-i18n-aria-label="reader.zoomIn" aria-label="Perbesar">+</button>
              </div>
              <p class="pdfjs-status" id="reader-pdf-status" role="status" aria-live="polite"></p>
              <div class="pdfjs-page-viewport"><div class="pdfjs-pages"></div></div>
            </div>
          </div>
          <div class="reader-text" id="reader-text" data-i18n-aria-label="reader.text.aria" aria-label="Edisi teks tertata" hidden></div>
        </div>
      </div>
      <footer class="reader-footer">
        <p id="reader-edition-status"></p>
        <div class="reader-actions">
          <a class="reader-file-link" id="reader-file-link" href="#" target="_blank" rel="noopener noreferrer"><span data-i18n="reader.original.open">Buka PDF asli</span> ${icon.arrow}</a>
          <a class="download-button" id="reader-download" href="#" target="_blank" rel="noopener noreferrer" download>Unduh PDF</a>
          <div class="offline-pdf-control">
            <button class="offline-pdf-toggle" id="reader-offline-toggle" type="button" disabled></button>
            <p class="offline-pdf-status" id="reader-offline-status" role="status" aria-live="polite"></p>
          </div>
        </div>
      </footer>
    </div>
  </dialog>
  <dialog class="saved-dialog" id="saved-dialog" aria-labelledby="saved-dialog-title">
    <div class="saved-dialog-header">
      <h2 id="saved-dialog-title" data-i18n="saved.label">Tersimpan</h2>
      <button class="dialog-close" id="saved-dialog-close" type="button" data-i18n-aria-label="saved.close" aria-label="Tutup daftar tersimpan">${icon.close}</button>
    </div>
    <p class="saved-empty" id="saved-empty" data-i18n="saved.empty" hidden>Belum ada item tersimpan.</p>
    <ul class="saved-list" id="saved-list"></ul>
  </dialog>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
`;

document.querySelector(".hero-panel").prepend(createCatalogHeroArt(document, "kitab"));

const localeSelect = document.querySelector("#locale-select");
localeSelect.value = initialLocale;
applyTranslations(document);

// The floating desktop header shows full language names; the compact mobile
// header only has room for the short codes.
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
const themeController = bindThemeToggle({
  button: themeToggle,
  translate,
  notify: announce
});
document.title = translate("site.title");
document.querySelector('meta[name="description"]').content = translate("site.description");
const searchInput = document.querySelector("#search-input");
const sortFilter = document.querySelector("#sort-filter");
const bookGrid = document.querySelector("#book-grid");
const readingHistorySection = document.querySelector("#reading-history");
const readingHistoryList = document.querySelector("#reading-history-list");
const resultsCount = document.querySelector("#results-count");
const savedToggle = document.querySelector("#saved-toggle");
const savedFilterToggle = document.querySelector("#saved-filter-toggle");
const initialRouteState = readCatalogRouteState(window.location.search);
searchInput.value = initialRouteState.query;
favoritesOnly = initialRouteState.savedOnly;
savedFilterToggle.setAttribute("aria-pressed", String(favoritesOnly));
function syncCatalogRoute() {
  const url = buildCatalogRouteUrl(window.location, {
    query: searchInput.value,
    savedOnly: favoritesOnly
  });
  window.history.replaceState(null, "", url);
}
const savedCount = document.querySelector("#saved-count");
const savedDialog = document.querySelector("#saved-dialog");
const savedList = document.querySelector("#saved-list");
const savedEmpty = document.querySelector("#saved-empty");
initializeSavedItems();
updateSavedCount();
renderSavedList();

function initializeSavedItems() {
  try {
    const migrationKey = "maktabah-saved-items-v1-legacy-imported";
    if (localStorage.getItem(migrationKey) === "1") {
      sharedSavedItems = listSavedItems();
    } else {
      sharedSavedItems = importLegacySavedItems(
        favorites.map((id) => ({ type: "book", id, savedAt: Date.now() }))
      );
      localStorage.setItem(migrationKey, "1");
    }
    favorites = sharedSavedItems
      .filter((item) => item.type === "book")
      .map((item) => item.id);
  } catch (error) {
    sharedSavedItemsAvailable = false;
    sharedSavedItems = favorites.map((id) => ({ type: "book", id, savedAt: 0 }));
    console.error("Daftar item tersimpan tidak dapat dimuat.", error);
    announce(translate("favorites.storageWarning"));
  }
}

function getSavedItemTypeLabel(item) {
  if (item.type === "quran-surah") {
    return translate("saved.surah", { id: Number(item.id) });
  }
  if (item.type === "quran-juz") {
    return translate("saved.juz", { id: Number(item.id) });
  }
  const key = item.type === "book"
    ? "navigation.catalog"
    : item.type.startsWith("quran-")
      ? "quran.navigation"
      : item.type === "dersler-item"
        ? "navigation.dersler"
        : "navigation.mutaalaa";
  return `${translate(key)} · ${item.id}`;
}

function renderSavedList() {
  savedList.replaceChildren();
  savedEmpty.hidden = sharedSavedItems.length > 0;
  for (const item of sharedSavedItems) {
    const presentation = resolveSavedItemPresentation(item, books);
    const label = presentation.title ?? (presentation.available
      ? getSavedItemTypeLabel(item)
      : translate("saved.unavailable", { id: item.id }));
    const row = element("li", "saved-list-item");
    let title;

    if (item.type === "book" && presentation.available) {
      title = element("button", "saved-list-title", label);
      title.type = "button";
      title.addEventListener("click", () => {
        const book = books.find((entry) => entry.id === item.id);
        if (!book) return;
        savedDialog.close();
        openReader(book);
      });
    } else if (presentation.available && presentation.href) {
      title = element("a", "saved-list-title", label);
      title.href = presentation.href;
      title.dir = "auto";
    } else {
      title = element("span", "saved-list-title is-unavailable", label);
    }

    const remove = element("button", "saved-list-remove", translate("saved.remove"));
    remove.type = "button";
    remove.setAttribute("aria-label", `${translate("saved.remove")} ${item.id}`);
    remove.addEventListener("click", () => toggleSavedItem(item, false));
    row.append(title, remove);
    savedList.append(row);
  }
}

function updateSavedCount() {
  savedCount.textContent = sharedSavedItemsAvailable
    ? formatNumber(sharedSavedItems.length)
    : "—";
}

function refreshSharedSavedItems() {
  try {
    sharedSavedItems = listSavedItems();
    sharedSavedItemsAvailable = true;
    favorites = sharedSavedItems
      .filter((item) => item.type === "book")
      .map((item) => item.id);
  } catch (error) {
    sharedSavedItemsAvailable = false;
    console.error("Daftar item tersimpan tidak dapat dimuat.", error);
    announce(translate("favorites.storageWarning"));
  }
  updateSavedCount();
  renderSavedList();
  if (!isQuranPath && catalogStatus === "ready") render();
}

async function openSavedDialog() {
  if (isQuranPath && books.length === 0) {
    try {
      books = await loadCatalogBooks();
    } catch (error) {
      console.error("Metadata kitab tersimpan tidak dapat dimuat.", error);
      announce(translate("favorites.storageWarning"));
    }
  }
  renderSavedList();
  savedDialog.showModal();
}

const readerDialog = document.querySelector("#reader-dialog");
const readerOfflineToggle = document.querySelector("#reader-offline-toggle");
const readerOfflineStatus = document.querySelector("#reader-offline-status");
const readerFrame = document.querySelector("#reader-frame");
const readerFrameWrap = document.querySelector("#reader-frame-wrap");
const readerPdfJs = document.querySelector("#reader-pdfjs");
let readerPdfReader = null;
let readerPdfReaderPromise = null;
const readerLayout = document.querySelector("#reader-layout");
const readerTocToggle = document.querySelector("#reader-toc-toggle");
const readerToc = document.querySelector("#reader-toc");
const readerTocEmpty = document.querySelector("#reader-toc-empty");
const readerTocList = document.querySelector("#reader-toc-list");
const readerTocSearch = document.querySelector("#reader-toc-search");
const readerTocPagination = document.querySelector("#reader-toc-pagination");
const readerTocPrevious = document.querySelector("#reader-toc-previous");
const readerTocNext = document.querySelector("#reader-toc-next");
const readerTocPage = document.querySelector("#reader-toc-page");
const readerText = document.querySelector("#reader-text");
const readerEditionToggle = document.querySelector("#reader-edition-toggle");
const viewToggle = document.querySelector(".view-toggle");
let offlinePdfStore = createOfflinePdfStore({
  sources: createOfflinePdfSources({
    books,
    catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
    mektubatMediaBaseUrl: KITAP_MEDIA_BASE_URL
  })
});

const quickSubjectFilters = document.querySelector("#quick-subject-filters");
const subjectDescription = element("p", "subject-description");
subjectDescription.id = "subject-description";
subjectDescription.hidden = true;
subjectDescription.setAttribute("aria-live", "polite");
quickSubjectFilters?.insertAdjacentElement("afterend", subjectDescription);
const loadBookOutline = createBookOutlineLoader(async (bookId) => {
  const url = new URL(
    `${import.meta.env.BASE_URL}book-outlines/${encodeURIComponent(bookId)}.json`,
    window.location.href
  );
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Outline request failed with status ${response.status}.`);
  return response.json();
});

function loadPdfReader() {
  if (readerPdfReader) return Promise.resolve(readerPdfReader);
  if (!readerPdfReaderPromise) {
    readerPdfReaderPromise = import("./pdfReader.js")
      .then(({ createPdfReader }) => {
        readerPdfReader = createPdfReader(readerPdfJs, translate);
        return readerPdfReader;
      })
      .catch((error) => {
        readerPdfReaderPromise = null;
        throw error;
      });
  }
  return readerPdfReaderPromise;
}

function setReaderOfflineStatus(key, parameters = {}) {
  readerOfflineStatus.dataset.messageKey = key ?? "";
  readerOfflineStatus.dataset.percent = String(parameters.percent ?? "");
  readerOfflineStatus.textContent = key ? translate(key, parameters) : "";
}

function updateReaderOfflineControl(book, record) {
  if (currentBook !== book) return;
  const canSave = offlinePdfStore.canSave(book.id);
  readerOfflineToggle.disabled = !canSave;
  readerOfflineToggle.dataset.saved = String(Boolean(record));
  readerOfflineToggle.textContent = translate(
    !canSave
      ? "reader.offline.unavailable"
      : record
        ? "reader.offline.remove"
        : "reader.offline.save"
  );
  setReaderOfflineStatus(
    !canSave ? "reader.offline.unavailable" : record ? "reader.offline.saved" : ""
  );
}

function loadReaderOfflineRecord(book) {
  readerOfflineToggle.disabled = true;
  readerOfflineToggle.dataset.saved = "false";
  if (!offlinePdfStore.canSave(book.id)) {
    updateReaderOfflineControl(book, null);
    return Promise.resolve(null);
  }

  readerOfflineToggle.textContent = translate("reader.offline.save");
  setReaderOfflineStatus("");
  return offlinePdfStore.get(book.id)
    .then((record) => {
      updateReaderOfflineControl(book, record);
      return record;
    })
    .catch((error) => {
      console.error(`Offline PDF status for ${book.id} could not be read.`, error);
      if (currentBook === book) {
        updateReaderOfflineControl(book, null);
        setReaderOfflineStatus("reader.offline.storageError");
      }
      return null;
    });
}

function getBookSubjectLabel(book) {
  return translate(book.subjectId ? `subject.${book.subjectId}` : "subject.needsReview");
}

function makeSubjectFilterButton(subjectId) {
  const labelKey = subjectId ? `subject.${subjectId}` : "subject.all";
  const button = element("button", "subject-filter-button quick-filter-button");
  button.type = "button";
  button.dataset.subjectId = subjectId;
  button.setAttribute("aria-pressed", String(selectedSubjectId === subjectId));
  const label = element("span", "", translate(labelKey));
  button.append(label);
  button.addEventListener("click", () => {
    selectedSubjectId = subjectId;
    currentPage = 1;
    render();
  });
  return button;
}

const subjectDescriptionIds = new Set([
  "fikih-hukum-islam",
  "tafsir",
  "quran",
  "hadis",
  "aqidah-kalam",
  "bahasa-arab",
  "tanya-jawab-islam"
]);

function renderSubjectDescription() {
  const key = subjectDescriptionIds.has(selectedSubjectId)
    ? `subject.description.${selectedSubjectId}`
    : "";
  subjectDescription.hidden = !key;
  subjectDescription.textContent = key ? translate(key) : "";
}

function populateSubjectFilters() {
  quickSubjectFilters.replaceChildren(
    makeSubjectFilterButton(""),
    ...catalogSubjectIds.map((subjectId) => makeSubjectFilterButton(subjectId))
  );
}

function makeHadithDriveCollection() {
  const section = element("section", "hadith-drive-collection");
  section.append(createCatalogHeroArt(document, "hadis"));
  const copy = element("div", "hadith-drive-copy");
  const titleEl = element("h3", "hadith-drive-title");
  titleEl.innerHTML = translate("subject.hadithDrive.title");
  copy.append(titleEl);
  copy.append(element(
    "p",
    "hadith-drive-text",
    translate("subject.hadithDrive.description")
  ));
  section.append(copy);

  // Stats pills
  const stats = element("div", "hadith-drive-stats");
  const hadisCount = books.filter((b) => b.subjectId === "hadis").length;
  const usulHadisCount = books.filter((b) => b.subjectId === "usul-hadis").length;
  const totalHadis = hadisCount + usulHadisCount;

  const statPill = element("span", "hadith-stat-pill");
  statPill.textContent = translate("subject.hadithDrive.statBooks", { count: formatNumber(totalHadis) });
  stats.append(statPill);

  const categories = [
    { key: "hadis-koleksi", label: translate("subject.hadithDrive.catKoleksi") },
    { key: "hadis-syarah", label: translate("subject.hadithDrive.catSyarah") },
    { key: "usul-hadis", label: translate("subject.usul-hadis") }
  ];
  categories.forEach(({ label }) => {
    const pill = element("span", "hadith-cat-pill", label);
    stats.append(pill);
  });
  section.append(stats);
  return section;
}

const knownCrossCatalogSurahs = [
  { id: 1, name: "Al-Fatihah", arabic: "الفاتحة", page: 1, keywords: ["fatihah", "faatiha", "pembuka"] },
  { id: 2, name: "Al-Baqarah", arabic: "البقرة", page: 2, keywords: ["baqarah", "baqara", "sapi"] },
  { id: 3, name: "Ali 'Imran", arabic: "آل عمران", page: 50, keywords: ["imran", "imraan", "ali imran"] },
  { id: 4, name: "An-Nisa'", arabic: "النساء", page: 77, keywords: ["nisa", "nisaa", "wanita"] },
  { id: 18, name: "Al-Kahf", arabic: "الكهف", page: 293, keywords: ["kahf", "gua"] },
  { id: 36, name: "Ya-Sin", arabic: "يس", page: 440, keywords: ["yasin", "ya-sin", "yaseen"] },
  { id: 55, name: "Ar-Rahman", arabic: "الرحمن", page: 531, keywords: ["rahman", "ar-rahman", "pemurah"] },
  { id: 56, name: "Al-Waqi'ah", arabic: "الواقعة", page: 534, keywords: ["waqiah", "waqia", "hari kiamat"] },
  { id: 67, name: "Al-Mulk", arabic: "الملك", page: 562, keywords: ["mulk", "kerajaan", "tabarak"] },
  { id: 112, name: "Al-Ikhlas", arabic: "الإخلاص", page: 604, keywords: ["ikhlas", "ikhlaas", "qul huwallahu ahad"] },
  { id: 113, name: "Al-Falaq", arabic: "الفلق", page: 604, keywords: ["falaq", "subuh"] },
  { id: 114, name: "An-Nas", arabic: "الناس", page: 604, keywords: ["nas", "naas", "manusia"] }
];

const knownCrossCatalogLessons = [
  { title: "Kitab Al-Quduri (Fiqih)", href: "/dersler.html", keywords: ["quduri", "kuduri", "fiqih", "fiqh"] },
  { title: "Mektubat Kırk Mana", href: "/dersler.html", keywords: ["mektubat", "kirk mana", "mana"] },
  { title: "Emsile (Ilmu Sharaf)", href: "/dersler.html", keywords: ["emsile", "tashrif", "sharaf", "shorof"] },
  { title: "Talhis Al-Miftah (Balaghah)", href: "/dersler.html", keywords: ["talhis", "balaghah", "maani"] },
  { title: "Ruang Belajar Mandiri (Muta'alaa)", href: "/mutaalaa.html", keywords: ["belajar", "mutaalaa", "dersiam"] }
];

function makeCrossCatalogSearchBox(rawQuery) {
  if (!rawQuery || typeof rawQuery !== "string") return null;
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return null;

  const matchedSurahs = knownCrossCatalogSurahs.filter((s) =>
    s.name.toLowerCase().includes(q) ||
    s.arabic.includes(q) ||
    s.keywords.some((k) => k.includes(q))
  ).slice(0, 2);

  const matchedLessons = knownCrossCatalogLessons.filter((l) =>
    l.title.toLowerCase().includes(q) ||
    l.keywords.some((k) => k.includes(q))
  ).slice(0, 2);

  if (matchedSurahs.length === 0 && matchedLessons.length === 0) return null;

  const box = element("div", "cross-catalog-discovery");
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", "Temuan di katalog lain");

  const header = element("div", "cross-catalog-discovery-header");
  const badge = element("span", "cross-catalog-badge", "Lintas Katalog");
  const heading = element("strong", "cross-catalog-title", "Temuan Terkait di Ekosistem Maktabah");
  header.append(badge, heading);
  box.append(header);

  const list = element("div", "cross-catalog-items");
  for (const s of matchedSurahs) {
    const item = element("div", "cross-catalog-item");
    const tag = element("span", "cross-catalog-item-tag tag-quran", "Al-Qur'an");
    const textWrap = element("div", "cross-catalog-item-info");
    const title = element("span", "cross-catalog-item-title", `Surah ${s.name} (${s.arabic})`);
    const actionSurah = element("a", "cross-catalog-link", "Baca Surah");
    actionSurah.href = `/quran/surah/${s.id}`;
    const actionMushaf = element("a", "cross-catalog-link cross-catalog-link-secondary", `Buka Mushaf Hal. ${s.page}`);
    actionMushaf.href = `/quran/mushaf?page=${s.page}`;
    textWrap.append(title);
    item.append(tag, textWrap, actionSurah, actionMushaf);
    list.append(item);
  }

  for (const l of matchedLessons) {
    const item = element("div", "cross-catalog-item");
    const tag = element("span", "cross-catalog-item-tag tag-dersler", "Dersler");
    const textWrap = element("div", "cross-catalog-item-info");
    const title = element("span", "cross-catalog-item-title", l.title);
    const action = element("a", "cross-catalog-link", "Buka Pelajaran ↗");
    action.href = l.href;
    textWrap.append(title);
    item.append(tag, textWrap, action);
    list.append(item);
  }

  box.append(list);
  return box;
}

function makeQuranSubjectHighlight() {
  const section = element("section", "quran-subject-highlight");
  const copy = element("div", "quran-subject-highlight-copy");
  copy.append(element("h3", "quran-subject-highlight-title", translate("quran.subjectHighlight.title")));
  copy.append(element("p", "quran-subject-highlight-text", translate("quran.subjectHighlight.text")));
  const link = element("a", "quran-subject-highlight-link", translate("quran.subjectHighlight.action"));
  link.href = "/quran";
  section.append(copy, link);
  return section;
}

populateSubjectFilters();

function makeBookCard(book) {
  const article = element("article", "book-card");
  const displayTitle = getDisplayTitle(book);

  const cover = createBookCover(document, {
    title: displayTitle,
    label: getBookSubjectLabel(book),
    subjectId: book.subjectId,
    paletteKey: book.id,
    arabicTitle: book.arabicTitle ?? book.titleArabic
  });
  const coverButton = element("button", "cover-button");
  coverButton.type = "button";
  coverButton.setAttribute("aria-label", `${translate("book.read")}: ${displayTitle}`);
  coverButton.append(cover);
  coverButton.addEventListener("click", () => openReader(book));
  const meta = element("div", "book-meta");
  meta.append(element("span", "category-label", getBookSubjectLabel(book)));
  const languageLabel = getBookLanguageLabel(book, languages);
  if (languageLabel) meta.append(element("span", "language-label-small", languageLabel));
  const cardBody = element("div", "book-card-body");
  const title = element("h3", "book-title", displayTitle);
  title.dir = "auto";
  const actions = element("div", "book-actions");
  const readButton = element("button", "read-button", translate("book.read"));
  readButton.type = "button";
  readButton.setAttribute("aria-label", `${translate("book.read")}: ${displayTitle}`);
  readButton.addEventListener("click", () => openReader(book));
  actions.append(readButton, makeFavoriteButton(book, displayTitle));

  cardBody.append(title, actions);
  article.append(coverButton, meta, cardBody);
  return article;
}

function makeFavoriteButton(book, displayTitle = getDisplayTitle(book)) {
  const favoriteButton = element("button", `favorite-button${favorites.includes(book.id) ? " is-saved" : ""}`);
  favoriteButton.type = "button";
  favoriteButton.innerHTML = icon.star;
  favoriteButton.setAttribute(
    "aria-label",
    translate(favorites.includes(book.id) ? "book.remove" : "book.save", { title: displayTitle })
  );
  favoriteButton.setAttribute("aria-pressed", String(favorites.includes(book.id)));
  favoriteButton.addEventListener("click", () => toggleFavorite(book.id));
  return favoriteButton;
}

function makeBookListItem(book) {
  const item = element("li", "subject-book-item");
  const title = getDisplayTitle(book);
  const cover = createBookCover(document, {
    title,
    label: getBookSubjectLabel(book),
    subjectId: book.subjectId,
    paletteKey: book.id,
    arabicTitle: book.arabicTitle ?? book.titleArabic
  });
  cover.className += " subject-book-cover";
  const readButton = element("button", "subject-book-title", title);
  readButton.type = "button";
  readButton.dir = "auto";
  readButton.setAttribute("aria-label", `${translate("book.read")}: ${title}`);
  readButton.addEventListener("click", () => openReader(book));

  const openButton = element("button", "subject-book-open", translate("book.read"));
  openButton.type = "button";
  openButton.setAttribute("aria-label", `${translate("book.read")}: ${title}`);
  openButton.addEventListener("click", () => openReader(book));

  item.append(cover, readButton, openButton, makeFavoriteButton(book, title));
  return item;
}

function render() {
  updateSavedCount();
  renderSavedList();
  savedFilterToggle.setAttribute("aria-pressed", String(favoritesOnly));
  if (catalogStatus !== "ready") {
    bookGrid.replaceChildren();
    bookGrid.setAttribute("aria-busy", String(catalogStatus === "loading"));
    resultsCount.textContent = translate(`catalog.${catalogStatus}`);
    document.querySelector("#catalog-pagination").hidden = true;
    const status = element("div", "empty-state");
    status.append(element("h3", "", translate(`catalog.${catalogStatus}.title`)));
    status.append(element("p", "", translate(`catalog.${catalogStatus}.text`)));
    if (catalogStatus === "error") {
      const retry = element("button", "text-button empty-reset", translate("catalog.retry"));
      retry.type = "button";
      retry.addEventListener("click", initializeCatalog);
      status.append(retry);
    }
    bookGrid.append(status);
    return;
  }

  bookGrid.removeAttribute("aria-busy");
  const filtered = filterBooks(books, {
    query: searchInput.value,
    subjectId: selectedSubjectId,
    favorites,
    favoritesOnly,
    sort: sortFilter.value
  });

  bookGrid.replaceChildren();
  if (selectedSubjectId === "quran") {
    bookGrid.append(makeQuranSubjectHighlight());
  }
  if (selectedSubjectId === "hadis") {
    bookGrid.append(makeHadithDriveCollection());
  }
  const crossCatalogCard = makeCrossCatalogSearchBox(searchInput.value);
  if (crossCatalogCard) {
    bookGrid.append(crossCatalogCard);
  }
  const listMode = Boolean(selectedSubjectId) || currentView === "list";
  const subjectList = listMode ? element("ul", "subject-book-list") : null;
  bookGrid.classList.toggle("is-subject-list", listMode);
  viewToggle.hidden = Boolean(selectedSubjectId);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visibleBooks = getVisibleBooks(filtered, {
    page: currentPage,
    pageSize
  });
  visibleBooks.forEach((book) => {
    if (subjectList) {
      subjectList.append(makeBookListItem(book));
    } else {
      bookGrid.append(makeBookCard(book));
    }
  });
  if (subjectList && filtered.length) bookGrid.append(subjectList);

  const pagination = document.querySelector("#catalog-pagination");
  pagination.hidden = pageCount === 1;
  document.querySelector("#page-indicator").textContent =
    translate("pagination.indicator", {
      page: formatNumber(currentPage),
      pages: formatNumber(pageCount),
      total: formatNumber(filtered.length)
    });
  document.querySelector("#previous-page").disabled = currentPage === 1;
  document.querySelector("#next-page").disabled = currentPage === pageCount;
  resultsCount.textContent = filtered.length
    ? translate("results.range", {
      start: formatNumber(start + 1),
      end: formatNumber(Math.min(start + pageSize, filtered.length)),
      total: formatNumber(filtered.length)
    })
    : translate("results.empty", { total: formatNumber(filtered.length) });
  quickSubjectFilters.querySelectorAll("[data-subject-id]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.subjectId === selectedSubjectId));
  });
  renderSubjectDescription();

  if (filtered.length === 0) {
    const empty = element("div", "empty-state");
    empty.append(element("h3", "", translate(favoritesOnly ? "empty.favorites.title" : "empty.notFound.title")));
    empty.append(element("p", "", favoritesOnly
      ? translate("empty.favorites.text")
      : translate("empty.notFound.text")));
    const reset = element("button", "text-button empty-reset", translate("empty.reset"));
    reset.type = "button";
    reset.addEventListener("click", resetFilters);
    empty.append(reset);
    bookGrid.append(empty);
  }
}

function renderReadingHistory() {
  if (!readingHistoryStore || catalogStatus !== "ready") {
    readingHistorySection.hidden = true;
    readingHistoryList.replaceChildren();
    return;
  }

  const booksById = new Map(books.map((book) => [book.id, book]));
  const recentBooks = readingHistoryStore.list()
    .slice(0, 3)
    .map(({ id }) => booksById.get(id))
    .filter(Boolean);

  readingHistoryList.replaceChildren();
  readingHistorySection.hidden = recentBooks.length === 0;
  for (const book of recentBooks) {
    const item = element("li", "recent-reading-item");
    const title = getDisplayTitle(book);
    const cover = createBookCover(document, {
      title,
      label: getBookSubjectLabel(book),
      subjectId: book.subjectId,
      paletteKey: book.id,
      arabicTitle: book.arabicTitle ?? book.titleArabic
    });
    cover.className += " recent-reading-cover";
    const copy = element("div", "recent-reading-copy");
    const titleLabel = element("span", "recent-reading-title", title);
    titleLabel.dir = "auto";
    const actions = element("div", "recent-reading-actions");
    const openButton = element("button", "recent-reading-open", translate("history.continue"));
    openButton.type = "button";
    openButton.dir = "auto";
    openButton.setAttribute("aria-label", translate("history.open", { title }));
    openButton.addEventListener("click", () => openReader(book));

    const removeButton = element("button", "recent-reading-remove", translate("history.remove"));
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", translate("history.removeTitle", { title }));
    removeButton.addEventListener("click", () => {
      try {
        readingHistoryStore.remove(book.id);
        renderReadingHistory();
      } catch (error) {
        console.error("Riwayat baca tidak dapat diperbarui.", error);
        announce(translate("history.storageWarning"));
      }
    });

    actions.append(openButton, removeButton);
    copy.append(titleLabel, actions);
    item.append(cover, copy);
    readingHistoryList.append(item);
  }
}

async function initializeCatalog() {
  catalogStatus = "loading";
  render();
  try {
    books = await loadCatalogBooks();
    offlinePdfStore = createOfflinePdfStore({
      sources: createOfflinePdfSources({
        books,
        catalogMediaBaseUrl: KITAP_THIRD_MEDIA_BASE_URL,
        mektubatMediaBaseUrl: KITAP_MEDIA_BASE_URL
      })
    });
    languages = getLanguageLabels();
    catalogStatus = "ready";
    const heroBookCount = document.querySelector("#hero-book-count");
    if (heroBookCount) heroBookCount.textContent = formatNumber(books.length);
    render();
    try {
      readingHistoryStore = createReadingHistoryStore({ books });
      renderReadingHistory();
    } catch (error) {
      readingHistoryStore = null;
      console.error("Riwayat baca tidak tersedia.", error);
      announce(translate("history.storageWarning"));
    }
  } catch (error) {
    console.error("Katalog kitab gagal dimuat.", error);
    catalogStatus = "error";
    render();
  }
}

function toggleFavorite(id) {
  const saved = !favorites.includes(id);
  toggleSavedItem({ type: "book", id, savedAt: Date.now() }, saved);
}

function toggleSavedItem(item, saved) {
  try {
    sharedSavedItems = setSavedItem(
      { ...item, savedAt: saved ? Date.now() : item.savedAt },
      saved
    );
    sharedSavedItemsAvailable = true;
  } catch (error) {
    sharedSavedItemsAvailable = false;
    sharedSavedItems = saved
      ? [...sharedSavedItems.filter((entry) => entry.type !== item.type || entry.id !== item.id), item]
      : sharedSavedItems.filter((entry) => entry.type !== item.type || entry.id !== item.id);
    console.error(`Item tersimpan ${saved ? "gagal disimpan" : "gagal dihapus"}.`, error);
  }

  let legacyStorageAvailable = true;
  if (item.type === "book") {
    favorites = sharedSavedItems
      .filter((entry) => entry.type === "book")
      .map((entry) => entry.id);
    legacyStorageAvailable = saveFavorites();
    registerOfflineShell();
  }
  render();
  announce(translate(sharedSavedItemsAvailable && legacyStorageAvailable
    ? saved ? "toast.saved" : "toast.removed"
    : "favorites.storageWarning"));
}

function renderReaderOutline() {
  readerTocList.replaceChildren();
  const result = getOutlinePage(currentOutline, {
    page: currentOutlinePage,
    pageSize: 100,
    query: readerTocSearch.value
  });
  currentOutlinePage = result.page;
  readerTocEmpty.hidden = result.total > 0;
  readerTocEmpty.textContent = result.total
    ? ""
    : translate(currentOutlineState === "loaded" && currentOutline.length
      ? "reader.toc.noResults"
      : `reader.toc.${currentOutlineState}`);
  readerTocSearch.hidden = currentOutline.length === 0;
  readerTocPagination.hidden = result.total === 0;
  readerTocPrevious.disabled = result.page <= 1;
  readerTocNext.disabled = result.page >= result.pageCount;
  readerTocPage.textContent = translate("reader.toc.page", {
    page: formatNumber(result.page),
    pages: formatNumber(result.pageCount),
    total: formatNumber(result.total)
  });

  for (const entry of result.entries) {
    const item = element("li", "reader-toc-item");
    const button = element("button", "reader-toc-link");
    button.type = "button";
    button.setAttribute("dir", "auto");
    button.append(
      element("span", "reader-toc-title", entry.title),
      element("span", "reader-toc-page", formatNumber(entry.page))
    );
    button.addEventListener("click", () => {
      if (currentReaderEdition === "text") {
        readerText.querySelector(`[data-page="${entry.page}"]`)?.scrollIntoView({ block: "start" });
      } else if (currentReaderUsesPdfJs) {
        readerPdfReader?.setPage(entry.page);
      } else {
        const target = new URL(currentBook.previewUrl);
        target.hash = `page=${entry.page}`;
        readerFrame.src = target.href;
      }
      if (window.matchMedia("(max-width: 720px)").matches) {
        readerToc.hidden = true;
        readerLayout.classList.remove("has-toc");
        readerTocToggle.setAttribute("aria-expanded", "false");
      }
    });
    item.append(button);
    readerTocList.append(item);
  }
}

function renderReviewedTextEdition() {
  readerText.replaceChildren();
  readerText.dir = "auto";
  for (const page of currentTextEdition.pages) {
    const section = element("section", "reader-text-page");
    section.dataset.page = String(page.page);
    section.append(element("p", "reader-text-page-number", translate("reader.page", {
      page: formatNumber(page.page)
    })));
    if (typeof page.heading === "string" && page.heading.trim()) {
      const heading = element("h3", "reader-text-heading", page.heading.trim());
      heading.dir = "auto";
      section.append(heading);
    }
    const text = element("p", "reader-text-copy", page.text);
    text.dir = "auto";
    section.append(text);
    readerText.append(section);
  }
}

function setReaderEdition(edition) {
  currentReaderEdition = edition;
  const showingText = edition === "text";
  readerFrameWrap.hidden = showingText;
  readerText.hidden = !showingText;
  readerEditionToggle.querySelectorAll("[data-edition]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.edition === edition));
  });
  document.querySelector("#reader-edition-status").textContent = showingText
    ? translate("reader.edition.reviewed")
    : translate("reader.edition.original");
}

function openReader(book) {
  currentBook = book;
  if (readingHistoryStore) {
    try {
      readingHistoryStore.recordOpen(book);
      renderReadingHistory();
    } catch (error) {
      console.error("Riwayat baca tidak dapat diperbarui.", error);
      announce(translate("history.storageWarning"));
    }
  }
  const displayTitle = getDisplayTitle(book);
  currentOutline = getBookOutline(book);
  currentOutlineState = currentOutline.length
    ? "loaded"
    : book.outlineAvailable ? "loading" : "empty";
  currentOutlinePage = 1;
  readerTocSearch.value = "";
  readerLayout.classList.remove("has-toc");
  currentTextEdition = getReviewedTextEdition(book);
  document.querySelector("#reader-title").textContent = displayTitle;
  document.querySelector("#reader-title").dir = "auto";
  document.querySelector("#reader-category").textContent =
    `${getBookSubjectLabel(book)} · ${languages[book.language] ?? languages.unknown}`;
  document.querySelector("#reader-category").dir = "auto";
  document.querySelector("#reader-file-link").href = book.sourceUrl;
  document.querySelector("#reader-original-link").href = book.sourceUrl;
  const download = document.querySelector("#reader-download");
  download.href = book.downloadUrl;
  download.textContent = translate("reader.download", { format: book.format.toUpperCase() });
  readerFrame.title = translate("reader.pdf.title", { title: displayTitle });
  readerFrameWrap.hidden = false;
  readerText.hidden = true;
  readerEditionToggle.hidden = !currentTextEdition;
  readerToc.hidden = true;
  readerTocToggle.setAttribute("aria-expanded", "false");
  readerTocToggle.setAttribute("aria-label", translate("reader.toc.show"));
  readerTocEmpty.hidden = false;
  renderReaderOutline();
  const offlinePdfLookup = loadReaderOfflineRecord(book);
  if ((currentOutline.length || book.outlineAvailable) &&
      window.matchMedia("(min-width: 721px)").matches) {
    readerToc.hidden = false;
    readerLayout.classList.add("has-toc");
    readerTocToggle.setAttribute("aria-expanded", "true");
    readerTocToggle.setAttribute("aria-label", translate("reader.toc.hide"));
  }
  if (book.outlineAvailable && !currentOutline.length) {
    loadBookOutline(book)
      .then((outline) => {
        if (currentBook !== book) return;
        currentOutline = outline;
        currentOutlineState = "loaded";
        renderReaderOutline();
      })
      .catch((error) => {
        if (currentBook !== book) return;
        currentOutlineState = "error";
        console.error(`The contents for ${book.id} could not be loaded.`, error);
        renderReaderOutline();
      });
  }
  if (currentTextEdition) renderReviewedTextEdition();
  setReaderEdition("pdf");
  if (!currentTextEdition) {
    document.querySelector("#reader-edition-status").textContent =
      translate("reader.status.noText");
  }
  readerDialog.showModal();
  currentReaderUsesPdfJs = shouldUsePdfJsReader(book);
  if (currentReaderUsesPdfJs) {
    readerFrame.src = "about:blank";
    readerFrame.hidden = true;
    readerPdfJs.hidden = false;
    document.querySelector("#reader-pdf-status").textContent = translate("reader.pdf.loading");
    loadPdfReader()
      .then(async (reader) => {
        if (currentBook !== book || !currentReaderUsesPdfJs) return;
        const record = navigator.onLine
          ? await Promise.race([
            offlinePdfLookup,
            new Promise((resolve) => window.setTimeout(() => resolve(null), 75))
          ])
          : await offlinePdfLookup;
        if (currentBook !== book || !currentReaderUsesPdfJs) return;
        const source = record
          ? new Uint8Array(await record.blob.arrayBuffer())
          : book.previewUrl;
        if (currentBook === book && currentReaderUsesPdfJs) {
          reader.open(source);
        }
      })
      .catch((error) => {
        console.error("The in-app PDF reader could not be loaded.", error);
        document.querySelector("#reader-pdf-status").textContent = translate("reader.pdf.error");
      });
  } else {
    if (readerPdfReader) readerPdfReader.close();
    readerPdfJs.hidden = true;
    readerFrame.hidden = false;
    readerFrame.src = book.previewUrl;
  }
}

function closeReader() {
  readerDialog.close();
}

function resetReader() {
  readerFrame.src = "about:blank";
  readerFrame.hidden = false;
  readerPdfJs.hidden = true;
  readerPdfReader?.close();
  readerToc.hidden = true;
  readerText.replaceChildren();
  currentBook = null;
  currentOutline = [];
  currentOutlineState = "empty";
  currentOutlinePage = 1;
  readerTocSearch.value = "";
  currentTextEdition = null;
  currentReaderUsesPdfJs = false;
  readerOfflineToggle.disabled = true;
  readerOfflineToggle.dataset.saved = "false";
  readerOfflineToggle.textContent = "";
  setReaderOfflineStatus("");
}

function resetFilters() {
  if (searchRenderTimer !== null) {
    window.clearTimeout(searchRenderTimer);
    searchRenderTimer = null;
  }
  searchInput.value = "";
  selectedSubjectId = "";
  sortFilter.value = "title-asc";
  favoritesOnly = false;
  currentPage = 1;
  savedFilterToggle.setAttribute("aria-pressed", "false");
  syncCatalogRoute();
  render();
}

function refreshReaderLocale() {
  if (!currentBook) return;
  const displayTitle = getDisplayTitle(currentBook);
  document.querySelector("#reader-title").textContent = displayTitle;
  document.querySelector("#reader-title").dir = "auto";
  document.querySelector("#reader-category").textContent =
    `${getBookSubjectLabel(currentBook)} · ${languages[currentBook.language] ?? languages.unknown}`;
  document.querySelector("#reader-category").dir = "auto";
  document.querySelector("#reader-download").textContent = translate("reader.download", {
    format: currentBook.format.toUpperCase()
  });
  readerOfflineToggle.textContent = translate(
    !offlinePdfStore.canSave(currentBook.id)
      ? "reader.offline.unavailable"
      : readerOfflineToggle.dataset.saved === "true"
        ? "reader.offline.remove"
        : "reader.offline.save"
  );
  const offlineStatusKey = readerOfflineStatus.dataset.messageKey;
  if (offlineStatusKey) {
    setReaderOfflineStatus(offlineStatusKey, {
      percent: readerOfflineStatus.dataset.percent
    });
  }
  readerFrame.title = translate("reader.pdf.title", { title: displayTitle });
  readerPdfReader?.refreshLabels();
  renderReaderOutline();
  if (currentTextEdition) renderReviewedTextEdition();
  setReaderEdition(currentReaderEdition);
  if (!currentTextEdition) {
    document.querySelector("#reader-edition-status").textContent =
      translate("reader.status.noText");
  }
  readerTocToggle.setAttribute(
    "aria-label",
    translate(readerToc.hidden ? "reader.toc.show" : "reader.toc.hide")
  );
}

function refreshLocale() {
  setLocale(localeSelect.value);
  languages = getLanguageLabels();
  applyTranslations(document);
  syncLocaleOptionLabels();
  themeController.refreshLabel();
  document.title = translate("site.title");
  document.querySelector('meta[name="description"]').content = translate("site.description");
  populateSubjectFilters();
  render();
  renderReadingHistory();
  refreshReaderLocale();
  quranController?.refresh();
}

localeSelect.addEventListener("change", refreshLocale);
searchInput.addEventListener("input", () => {
  currentPage = 1;
  syncCatalogRoute();
  if (searchRenderTimer !== null) window.clearTimeout(searchRenderTimer);
  searchRenderTimer = window.setTimeout(() => {
    searchRenderTimer = null;
    render();
  }, 120);
});
sortFilter.addEventListener("change", () => { currentPage = 1; render(); });
savedToggle.addEventListener("click", () => {
  openSavedDialog();
});
savedFilterToggle.addEventListener("click", () => {
  favoritesOnly = !favoritesOnly;
  currentPage = 1;
  savedFilterToggle.setAttribute("aria-pressed", String(favoritesOnly));
  syncCatalogRoute();
  render();
});
document.querySelector("#saved-dialog-close").addEventListener("click", () => savedDialog.close());
window.addEventListener("storage", (event) => {
  if (event.key !== "maktabah-saved-items-v1" && event.key !== null) return;
  refreshSharedSavedItems();
});
document.querySelector("#reset-filters").addEventListener("click", resetFilters);
document.querySelector("#previous-page").addEventListener("click", () => {
  currentPage -= 1;
  render();
  document.querySelector("#catalog-title").scrollIntoView({ block: "start" });
});
document.querySelector("#next-page").addEventListener("click", () => {
  currentPage += 1;
  render();
  document.querySelector("#catalog-title").scrollIntoView({ block: "start" });
});
document.querySelector("#dialog-close").addEventListener("click", closeReader);
readerOfflineToggle.addEventListener("click", async () => {
  const book = currentBook;
  if (!book || !offlinePdfStore.canSave(book.id)) return;

  const removing = readerOfflineToggle.dataset.saved === "true";
  readerOfflineToggle.disabled = true;
  try {
    if (removing) {
      await offlinePdfStore.remove(book.id);
      updateReaderOfflineControl(book, null);
      setReaderOfflineStatus("reader.offline.removed");
    } else {
      setReaderOfflineStatus("reader.offline.saving");
      await offlinePdfStore.save(book.id, {
        onProgress(progress) {
          if (progress.percent === null) {
            setReaderOfflineStatus("reader.offline.saving");
            return;
          }
          setReaderOfflineStatus("reader.offline.progress", {
            percent: formatNumber(progress.percent)
          });
        }
      });
      updateReaderOfflineControl(book, { id: book.id });
      setReaderOfflineStatus("reader.offline.saved");
    }
  } catch (error) {
    console.error(`Offline PDF action for ${book.id} failed.`, error);
    setReaderOfflineStatus(
      /Ruang penyimpanan perangkat tidak cukup/i.test(error.message)
        ? "reader.offline.quotaError"
        : "reader.offline.error"
    );
    if (currentBook === book) readerOfflineToggle.disabled = false;
  }
});
readerTocToggle.addEventListener("click", () => {
  const expanded = readerToc.hidden;
  readerToc.hidden = !expanded;
  readerLayout.classList.toggle("has-toc", expanded);
  readerTocToggle.setAttribute("aria-expanded", String(expanded));
  readerTocToggle.setAttribute(
    "aria-label",
    translate(expanded ? "reader.toc.hide" : "reader.toc.show")
  );
});
readerTocSearch.addEventListener("input", () => {
  currentOutlinePage = 1;
  renderReaderOutline();
});
readerTocPrevious.addEventListener("click", () => {
  currentOutlinePage -= 1;
  renderReaderOutline();
});
readerTocNext.addEventListener("click", () => {
  currentOutlinePage += 1;
  renderReaderOutline();
});
readerEditionToggle.addEventListener("click", (event) => {
  const button = event.target.closest("[data-edition]");
  if (button && currentTextEdition) setReaderEdition(button.dataset.edition);
});
readerDialog.addEventListener("click", (event) => {
  if (event.target === readerDialog) closeReader();
});
readerDialog.addEventListener("close", () => {
  resetReader();
});
document.querySelectorAll(".view-button").forEach((button) => {
  button.addEventListener("click", () => {
    currentView = button.dataset.view;
    document.querySelectorAll(".view-button").forEach((viewButton) => {
      const active = viewButton === button;
      viewButton.classList.toggle("is-active", active);
      viewButton.setAttribute("aria-pressed", String(active));
    });
    render();
  });
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
});

if (isQuranPath) {
  document.querySelector("#main").hidden = true;
  const quranRoot = document.querySelector("#quran-main");
  quranRoot.hidden = false;
  document.querySelector(".skip-link")?.setAttribute("href", "#quran-main");
  const catalogNavLink = document.querySelector('.main-nav a[href="/index.html#katalog"], .main-nav a[href="#katalog"]');
  catalogNavLink?.classList.remove("nav-current");
  catalogNavLink?.removeAttribute("aria-current");
  const quranNavLink = document.querySelector('.main-nav a[href="/quran"]');
  quranNavLink?.classList.add("nav-current");
  quranNavLink?.setAttribute("aria-current", "page");
  document.querySelectorAll(".mobile-nav-link").forEach((link) => {
    link.classList.remove("is-current");
    link.removeAttribute("aria-current");
  });
  const quranMobileLink = document.querySelector('.mobile-nav-link[href="/quran"]');
  quranMobileLink?.classList.add("is-current");
  quranMobileLink?.setAttribute("aria-current", "page");

  // Both requests start together and mounting waits for the stylesheet so the
  // reader never paints unstyled. Neither asset is fetched on any other route.
  Promise.all([
    import("./quran/quran.css"),
    import("./quran/main.js")
  ])
    .then(([, { mountQuran }]) => {
      quranController = mountQuran({
        root: quranRoot,
        pathname: window.location.pathname + window.location.search,
        locale: initialLocale,
        onSavedItemsChange: refreshSharedSavedItems,
        onSavedItemsError(error) {
          console.error("Item Al-Qur’an gagal disimpan.", error);
          announce(translate("favorites.storageWarning"));
        }
      });
    })
    .catch((error) => {
      console.error("Modul Al-Qur’an gagal dimuat.", error);
      quranRoot.replaceChildren();
      quranRoot.append(element("p", "quran-status", translate("quran.unavailable")));
    });
} else {
  initializeCatalog();
}
