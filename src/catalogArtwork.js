export const CATALOG_HERO_ASSETS = Object.freeze({
  kitab: "/images/illustrations/hero/hero-katalog-kitab-stitch.png",
  dersler: "/images/illustrations/hero/hero-dersler-stitch.png",
  "al-quran": "/images/illustrations/hero/hero-al-quran-stitch.png",
  quran: "/images/illustrations/hero/hero-al-quran-stitch.png",
  hadis: "/images/illustrations/hero/hero-hadits.svg",
  hadits: "/images/illustrations/hero/hero-hadits.svg"
});

const COVER_PALETTES = ["emerald", "ocean", "terracotta", "indigo", "amber", "teal"];
const COVER_DETAILS = Object.freeze({
  tafsir: { mark: "ت", label: "TAFSIR" },
  "fikih-hukum-islam": { mark: "ف", label: "FIQH" },
  quran: { mark: "۞", label: "QURAN" },
  "tajwid-qiraat": { mark: "ق", label: "QIRAAT" },
  "usul-fikih": { mark: "أ", label: "USUL FIQH" },
  hadis: { mark: "ح", label: "HADITH" },
  "usul-hadis": { mark: "ر", label: "USUL HADITH" },
  "aqidah-kalam": { mark: "ع", label: "AQIDAH" },
  "bahasa-arab": { mark: "ن", label: "ARABIC" },
  "sejarah-tarikh": { mark: "ت", label: "HISTORY" },
  dakwah: { mark: "د", label: "DA'WAH" },
  "tanya-jawab-islam": { mark: "س", label: "QUESTIONS" },
  "emsile-collection": { mark: "ص", label: "SARF" },
  kafiyah: { mark: "ن", label: "NAHWU" },
  awamil: { mark: "ع", label: "NAHWU" },
  maksud: { mark: "ص", label: "SARF" },
  sarf: { mark: "ص", label: "SARF" },
  bina: { mark: "ب", label: "SARF" },
  alaka: { mark: "ع", label: "ARABIC" },
  amali: { mark: "م", label: "MANTIQ" },
  isagoci: { mark: "م", label: "MANTIQ" },
  menar: { mark: "أ", label: "USUL" },
  "metni-akaid": { mark: "ع", label: "AKAID" },
  "nurul-izah": { mark: "ف", label: "FIQH" },
  izhar: { mark: "ن", label: "NAHWU" },
  "kuduri-serif": { mark: "ف", label: "FIQH" },
  talhis: { mark: "ب", label: "BELAGAT" }
});
const DEFAULT_COVER_DETAILS = { mark: "✦", label: "KITAB" };

function getCoverPalette(title, subjectId, paletteKey) {
  const identity = String(paletteKey ?? `${subjectId ?? ""}:${title ?? ""}`)
    .normalize("NFKC")
    .toLowerCase();
  let hash = 2166136261;

  for (const character of identity) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return COVER_PALETTES[(hash >>> 0) % COVER_PALETTES.length];
}

function appendArabicTitle(document, content, arabicTitle) {
  if (typeof arabicTitle !== "string" || !arabicTitle.trim()) return;

  const titleLayer = document.createElement("span");
  titleLayer.className = "catalog-book-cover-arabic-title";
  titleLayer.textContent = arabicTitle;
  titleLayer.dir = "rtl";
  titleLayer.lang = "ar";
  content.append(titleLayer);
}

function createCover(document, {
  title,
  subjectId,
  arabicTitle,
  paletteKey,
  label
}, variant) {
  const cover = document.createElement("div");
  const titleLength = Array.from(String(title ?? "")).length;
  cover.className = `catalog-book-cover ${variant}${titleLength > 32 ? " has-long-title" : ""}`;
  cover.setAttribute("aria-hidden", "true");
  cover.setAttribute("data-palette", getCoverPalette(title, subjectId, paletteKey));
  cover.setAttribute("data-ratio", "2 / 3");

  const face = document.createElement("span");
  face.className = "catalog-book-cover-face";

  const spine = document.createElement("span");
  spine.className = "catalog-book-cover-spine";

  const frame = document.createElement("span");
  frame.className = "catalog-book-cover-frame";

  const sheen = document.createElement("span");
  sheen.className = "catalog-book-cover-sheen";

  const content = document.createElement("span");
  content.className = "catalog-book-cover-content";

  const details = COVER_DETAILS[String(subjectId ?? "").toLowerCase()] ?? DEFAULT_COVER_DETAILS;
  const icon = document.createElement("span");
  icon.className = `catalog-book-cover-icon${variant === "ders-cover" ? " ders-cover-symbol" : ""}`;
  icon.textContent = details.mark;
  icon.setAttribute("aria-hidden", "true");

  const titleLayer = document.createElement("span");
  titleLayer.className = "catalog-book-cover-title";
  titleLayer.textContent = title;
  titleLayer.dir = "auto";
  titleLayer.lang = "auto";

  const tag = document.createElement("span");
  tag.className = "catalog-book-cover-tag";
  tag.textContent = typeof label === "string" && label.trim()
    ? label
    : details.label;

  content.append(icon, titleLayer);
  appendArabicTitle(document, content, arabicTitle);
  content.append(tag);
  face.append(spine, frame, sheen, content);
  cover.append(face);
  return cover;
}

export function createBookCover(document, options) {
  return createCover(document, options, "kitab-cover");
}

export function createDersCover(document, options) {
  return createCover(document, options, "ders-cover");
}

export function createCatalogHeroArt(document, catalogId) {
  const art = document.createElement("div");
  art.className = "catalog-hero-art";
  art.setAttribute("aria-hidden", "true");
  art.setAttribute("data-catalog", catalogId);
  art.setAttribute("data-ratio", "16 / 10");

  const image = document.createElement("img");
  image.className = "catalog-hero-art-image";
  image.setAttribute("src", CATALOG_HERO_ASSETS[catalogId] || CATALOG_HERO_ASSETS.kitab);
  image.setAttribute("alt", "");
  image.setAttribute("aria-hidden", "true");
  image.setAttribute("width", "1200");
  image.setAttribute("height", "896");
  image.setAttribute("decoding", "async");
  image.setAttribute("fetchpriority", "high");
  art.append(image);

  return art;
}
