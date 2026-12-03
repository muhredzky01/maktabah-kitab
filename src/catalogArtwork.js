export const CATALOG_HERO_ASSETS = Object.freeze({
  kitab: "/images/illustrations/hero/hero-katalog-kitab.svg",
  dersler: "/images/illustrations/hero/hero-dersler.svg",
  "al-quran": "/images/illustrations/hero/hero-al-quran.svg",
  quran: "/images/illustrations/hero/hero-al-quran.svg",
  hadis: "/images/illustrations/hero/hero-hadits.svg",
  hadits: "/images/illustrations/hero/hero-hadits.svg"
});

function appendArabicTitle(document, face, arabicTitle) {
  if (typeof arabicTitle !== "string" || !arabicTitle.trim()) return;

  const titleLayer = document.createElement("span");
  titleLayer.className = "catalog-book-cover-arabic-title";
  titleLayer.textContent = arabicTitle;
  titleLayer.dir = "rtl";
  titleLayer.lang = "ar";
  face.append(titleLayer);
}

export function createBookCover(document, { title, arabicTitle }) {
  const cover = document.createElement("div");
  cover.className = "catalog-book-cover kitab-cover";
  cover.setAttribute("aria-hidden", "true");
  cover.setAttribute("data-palette", "green");
  cover.setAttribute("data-ratio", "2 / 3");

  const face = document.createElement("span");
  face.className = "catalog-book-cover-face";

  const titleLayer = document.createElement("span");
  titleLayer.className = "catalog-book-cover-title";
  titleLayer.textContent = title;
  titleLayer.dir = "auto";
  titleLayer.lang = "auto";
  face.append(titleLayer);
  appendArabicTitle(document, face, arabicTitle);

  const frame = document.createElement("span");
  frame.className = "catalog-book-cover-frame";
  frame.setAttribute("aria-hidden", "true");
  face.append(frame);

  const bookmark = document.createElement("span");
  bookmark.className = "catalog-book-cover-bookmark";
  bookmark.setAttribute("aria-hidden", "true");

  cover.append(face, bookmark);
  return cover;
}

export function createDersCover(document, { title, subjectId, arabicTitle }) {
  const cover = document.createElement("div");
  cover.className = "catalog-book-cover ders-cover";
  cover.setAttribute("aria-hidden", "true");
  cover.setAttribute("data-palette", "green");
  cover.setAttribute("data-ratio", "2 / 3");

  const face = document.createElement("span");
  face.className = "catalog-book-cover-face";

  const titleLayer = document.createElement("span");
  titleLayer.className = "catalog-book-cover-title";
  titleLayer.textContent = title;
  titleLayer.dir = "auto";
  titleLayer.lang = "auto";
  face.append(titleLayer);
  appendArabicTitle(document, face, arabicTitle);

  const notebook = document.createElement("span");
  notebook.className = "ders-cover-symbol";
  notebook.setAttribute("aria-hidden", "true");
  face.append(notebook);

  cover.append(face);
  return cover;
}

export function createCatalogHeroArt(document, catalogId) {
  const art = document.createElement("div");
  art.className = "catalog-hero-art";
  art.setAttribute("aria-hidden", "true");
  art.setAttribute("data-catalog", catalogId);
  art.setAttribute("data-ratio", "4 / 3");

  const image = document.createElement("img");
  image.className = "catalog-hero-art-image";
  image.setAttribute("src", CATALOG_HERO_ASSETS[catalogId] || CATALOG_HERO_ASSETS.kitab);
  image.setAttribute("alt", "");
  image.setAttribute("aria-hidden", "true");
  image.setAttribute("width", "1200");
  image.setAttribute("height", "900");
  image.setAttribute("decoding", "async");
  art.append(image);

  return art;
}
