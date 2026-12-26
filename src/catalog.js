const indonesianTitlePattern =
  /\b(?:dan|dalam|untuk|dari|tentang|yang|hal|hukum|cara|seputar|ibadah|salat|shalat|sholat|fikih|fiqih|qurban|kurban|wanita|perempuan|puasa|sejarah|ilmu|masjid|mengenal|panduan|syariah|tinjauan|membaca|memahami|belajar|hadis|hadist|ramadhan|hijriyah|haidh|najis|hutang|berhutang|menyucikan|mensucikan|antara|persamaan|perbedaan|madzhab\w*|mazhab|shalawat|pro|kontra|mencari|sebagai|masalah|bolehkah|menurut|surat|ayat|bacaan|terkait|kalender|pengantar|muamalah|nikah|maulid|syafi|ijma|quran|tafsir|syari|siapa|ahli|waris|apakah|menyebabkan|jual-beli|biografi|tidak|jika|benar|semua|bidah|kenabian|halal|haram|penyimpangan|pembagian|keluarga|anak|pernikahan|bermakna|perempuan|sakit|sedang|surah|mahar|kufu|sah|tanya|jawab|menyikapi|jemaah|duha)\b/i;
const indonesianTitleOverrides = new Map([
  ["10-Sejarah Pembentukan Kalender Hijriyah", "Sejarah Pembentukan Kalender Hijriah"],
  ["13 Hal Yang Wajib Diketahui Tentang Ibadah Qurban", "13 Hal Penting yang Perlu Diketahui tentang Ibadah Kurban"],
  ["100-Siapa Ahli Waris Kita?", "Siapa yang Menjadi Ahli Waris Kita?"],
  ["101-Madzhabmu Rasulullah?", "Apakah Rasulullah Menjadi Mazhabmu?"],
  ["102-Khusyu Dalam Shalat", "Khusyuk dalam Salat"],
  ["103-Jima di Saat Haidh", "Hubungan Suami Istri saat Haid"],
  ["104-Al-Lamsu Hukum Sentuhan dalam Fiqih", "Hukum Sentuhan dalam Fikih (Al-Lamsu)"],
  ["105-Syarat Sah Shalat Mazhab Syafii #2", "Syarat Sah Salat menurut Mazhab Syafi'i (Bagian 2)"],
  ["106-Perempuan Haidh Masuk Masjid, Bolehkah?", "Bolehkah Perempuan Haid Memasuki Masjid?"],
  [
    "107-Kontroversi Akad Muallaq dan Aplikasinya pada Lembaga Keuangan Syariah",
    "Akad Muallaq pada Lembaga Keuangan Syariah: Penerapan dan Kontroversi"
  ],
  ["108-Shalat di Masjid Yang Ada Kuburannya", "Hukum Salat di Masjid yang Berdekatan dengan Makam"],
  ["109-Pro Kontra Maulid Nabi: Mencari Titik Kesepahaman", "Pro dan Kontra Maulid Nabi: Mencari Titik Temu"],
  [
    "111-Pencarian Dana Masjid di Jalanan Dalam Tinjauan Syariah",
    "Penggalangan Dana Masjid di Jalanan: Tinjauan Syariah"
  ],
  ["112-Ijma Sebagai Dalil Syari Ketiga", "Ijmak sebagai Dalil Syariah Ketiga"],
  ["114-Masalah Khilafiyah 4 Madzhab Terpopuler", "Perbedaan Pendapat dalam Empat Mazhab Populer"],
  ["116-Halalkah Sembelihan Orang yang Sedang Junub?", "Bolehkah Orang yang Junub Menyembelih Hewan?"],
  ["117-Jika Dhaif Suatu Hadits, Lantas Apa?", "Jika Hadis Dinilai Lemah, Apa yang Harus Dilakukan?"],
  ["118-Membaca Al-Quran Saat Haidh Bolehkah?", "Bolehkah Membaca Al-Qur'an saat Haid?"],
  ["120-Tidak Ada Label Halal MUI : Haram ?", "Apakah Produk Tanpa Label Halal MUI Pasti Haram?"],
  [
    "154-Praktek Shalat Praktis Versi Madzhab Syafiiy Dari Takbir Hingga Salam",
    "Panduan Praktis Salat Mazhab Syafi'i: dari Takbir hingga Salam"
  ],
  ["279-Ilmu Tafsir : Sebuah Pengantar", "Pengantar Ilmu Tafsir"],
  ["290-Cara Mensucikan Najis", "Cara Menyucikan Najis"],
  ["316-Yang Harus Diketahui Dari Puasa Syawal", "Hal-Hal yang Perlu Diketahui tentang Puasa Syawal"]
]);
const lowercaseTitleWords = new Set([
  "antara", "atau", "dan", "dari", "dalam", "dengan", "di", "hingga", "ke", "oleh", "pada", "untuk", "yang"
]);

export function getDisplayTitle(book) {
  const title = String(book?.title ?? "");
  if (book?.language && !["id", "unknown"].includes(book.language)) return title;
  const isNonArabicScript = !/\p{Script=Arabic}/u.test(title);
  const hasTurkishCharacters = /[çğıöşüİ]/u.test(title);
  const isIndonesian = book?.language === "id" ||
    (
      isNonArabicScript &&
      !hasTurkishCharacters &&
      (indonesianTitlePattern.test(title) || /^\d+\s*-\s*/.test(title))
    );
  if (!isIndonesian) return title;

  const override = indonesianTitleOverrides.get(title);
  if (override) return override;

  let displayTitle = title.replace(/^\d+\s*-\s*/, "");
  displayTitle = displayTitle
    .replace(/\bAL[\s-]*QUR'?AN\b/gi, "Al-Qur'an")
    .replace(/\b(?:shalat|sholat)\b/gi, "Salat")
    .replace(/\bfiqih\b/gi, "Fikih")
    .replace(/\bmadzhab\b/gi, "Mazhab")
    .replace(/\bqurban\b/gi, "Kurban")
    .replace(/\bhadist\b/gi, "Hadis")
    .replace(/\bhadits\b/gi, "Hadis")
    .replace(/\bshalawat\b/gi, "Salawat")
    .replace(/\bramadhan\b/gi, "Ramadan")
    .replace(/\bhijriyah\b/gi, "Hijriah")
    .replace(/\bhaidh\b/gi, "Haid")
    .replace(/\bkhusyu\b/gi, "Khusyuk")
    .replace(/\bsyafiiy\b/gi, "Syafi'i")
    .replace(/\bpraktek\b/gi, "Praktik")
    .replace(/\butang\b/gi, "Utang")
    .replace(/\bberhutang\b/gi, "Berutang")
    .replace(/\bfithr\b/gi, "Fitr")
    .replace(/\bmaal\b/gi, "Mal")
    .replace(/\bdhuha\b/gi, "Duha")
    .replace(/\bmensucikan\b/gi, "Menyucikan");

  return displayTitle.replace(/\b[A-Z][a-z]+\b/g, (word, offset) =>
    offset > 0 && lowercaseTitleWords.has(word.toLowerCase()) ? word.toLowerCase() : word
  );
}

export function getBookLanguageLabel(book, labels) {
  if (!book?.language || book.language === "unknown") return null;
  return labels[book.language] ?? null;
}

function normalize(value) {
  return String(value ?? "").normalize("NFKC").toLocaleLowerCase("id").trim();
}

const searchMetadataByBook = new WeakMap();
const titleCollator = new Intl.Collator("id", { numeric: true });

function getSearchMetadata(book) {
  const title = book.title;
  const language = book.language;
  const category = book.category;
  const pathText = book.path?.join(" ");
  const cached = searchMetadataByBook.get(book);

  if (
    cached &&
    cached.title === title &&
    cached.language === language &&
    cached.category === category &&
    cached.pathText === pathText
  ) {
    return cached;
  }

  const displayTitle = getDisplayTitle(book);
  const metadata = {
    title,
    language,
    category,
    pathText,
    displayTitle,
    normalizedSearchText: normalize(`${title} ${displayTitle} ${category} ${pathText}`)
  };
  searchMetadataByBook.set(book, metadata);
  return metadata;
}

export function filterBooks(books, options = {}) {
  const query = normalize(options.query);
  const favorites = new Set(options.favorites ?? []);
  const filtered = books.filter((book) => {
    const matchesQuery = !query || getSearchMetadata(book).normalizedSearchText.includes(query);
    const matchesCategory = !options.category || book.category === options.category;
    const matchesSubject = !options.subjectId ||
      (options.subjectId === "needs-review"
        ? !book.subjectId
        : book.subjectId === options.subjectId);
    const matchesReviewStatus = !options.needsReviewOnly || book.curationStatus === "needs-review";
    const matchesFavorites = !options.favoritesOnly || favorites.has(book.id);
    return matchesQuery && matchesCategory && matchesSubject && matchesReviewStatus && matchesFavorites;
  });

  return filtered.sort((a, b) => {
    const comparison = titleCollator.compare(
      getSearchMetadata(a).displayTitle,
      getSearchMetadata(b).displayTitle
    );
    return options.sort === "title-desc" ? -comparison : comparison;
  });
}

export function getVisibleBooks(books, { subjectId, page = 1, pageSize = 48 }) {
  const size = Number.isSafeInteger(pageSize) && pageSize > 0 ? pageSize : 48;
  const currentPage = Number.isSafeInteger(page) ? Math.max(1, page) : 1;
  return books.slice((currentPage - 1) * size, currentPage * size);
}

export function getBookOutline(book) {
  if (!["pdf-outline", "human-reviewed"].includes(book?.outlineSource) || !Array.isArray(book.outline)) {
    return [];
  }

  return book.outline
    .filter((entry) =>
      typeof entry?.title === "string" &&
      entry.title.trim() &&
      Number.isSafeInteger(entry.page) &&
      entry.page > 0 &&
      (!Number.isSafeInteger(book.pageCount) || entry.page <= book.pageCount)
    )
    .map(({ title, page }) => ({ title: title.trim(), page }));
}

export function getOutlinePage(outline, { page = 1, pageSize = 100, query = "" } = {}) {
  const size = Number.isSafeInteger(pageSize) && pageSize > 0 ? pageSize : 100;
  const search = String(query).trim().toLocaleLowerCase();
  const matches = search
    ? outline.filter((entry) => entry.title.toLocaleLowerCase().includes(search))
    : outline;
  const pageCount = Math.max(1, Math.ceil(matches.length / size));
  const currentPage = Number.isSafeInteger(page)
    ? Math.max(1, Math.min(page, pageCount))
    : 1;
  const start = (currentPage - 1) * size;

  return {
    entries: matches.slice(start, start + size),
    page: currentPage,
    pageCount,
    total: matches.length
  };
}

export function getReviewedTextEdition(book) {
  const edition = book?.textEdition;
  const pages = edition?.pages;
  const pageCount = edition?.pageCount;

  if (
    edition?.permission !== "approved" ||
    typeof edition.permissionEvidence !== "string" ||
    !edition.permissionEvidence.trim() ||
    !Array.isArray(pages) ||
    !Number.isSafeInteger(pageCount) ||
    pageCount < 1 ||
    pages.length !== pageCount
  ) {
    return null;
  }

  const pageNumbers = new Set();
  for (const page of pages) {
    if (
      !Number.isSafeInteger(page?.page) ||
      page.page < 1 ||
      page.page > pageCount ||
      pageNumbers.has(page.page) ||
      page.reviewStatus !== "human-reviewed" ||
      typeof page.text !== "string" ||
      !page.text.trim()
    ) {
      return null;
    }
    pageNumbers.add(page.page);
  }

  return pageNumbers.size === pageCount ? edition : null;
}
