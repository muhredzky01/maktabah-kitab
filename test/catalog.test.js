import assert from "node:assert/strict";
import test from "node:test";
import { filterBooks, getDisplayTitle, getVisibleBooks } from "../src/catalog.js";
import * as catalog from "../src/catalog.js";
import {
  excludedCatalogCategories,
  isExcludedCatalogBook
} from "../src/catalogExclusions.js";
import { books } from "../src/data.js";
import { isNonBookEntry, normalizeBookTitle } from "../src/driveCatalog.js";
import { catalogSubjectIds } from "../src/catalogTaxonomy.js";

const sampleBooks = [
  { id: "a", title: "Aqidah Sanusiyyah", category: "Akidah", language: "unknown", updated: "2024-12-24" },
  { id: "b", title: "Ar Rahiq Al Makhtum", category: "Sejarah", language: "unknown", updated: "2024-12-09" },
  { id: "c", title: "Abwabul Faraj", category: "Doa", language: "unknown", updated: "2024-12-29" }
];

test("unknown language metadata does not produce a catalog language label", () => {
  const labels = { id: "Bahasa Indonesia", ar: "Bahasa Arab", unknown: "Belum diverifikasi" };

  assert.equal(catalog.getBookLanguageLabel({ language: "unknown" }, labels), null);
  assert.equal(catalog.getBookLanguageLabel({ language: null }, labels), null);
  assert.equal(catalog.getBookLanguageLabel({ language: "ar" }, labels), "Bahasa Arab");
});

test("the catalog exposes the twelve approved study subjects in the requested order", () => {
  assert.deepEqual(catalogSubjectIds, [
    "tafsir",
    "fikih-hukum-islam",
    "quran",
    "tajwid-qiraat",
    "usul-fikih",
    "hadis",
    "usul-hadis",
    "aqidah-kalam",
    "bahasa-arab",
    "sejarah-tarikh",
    "dakwah",
    "tanya-jawab-islam"
  ]);
});

test("Indonesian display titles are polished without changing source titles or other languages", () => {
  const sourceTitle = "104-Al-Lamsu Hukum Sentuhan dalam Fiqih";
  const indonesianBook = { title: sourceTitle, language: "id" };
  const awkwardTitle = { title: "101-Madzhabmu Rasulullah?", language: "id" };
  const turkishBook = { title: "Büyük Şafii Fıkhı 1", language: "tr" };
  const arabicBook = { title: "15- كبرى اليقينيات الكونية", language: "ar" };

  assert.equal(getDisplayTitle(indonesianBook), "Hukum Sentuhan dalam Fikih (Al-Lamsu)");
  assert.equal(indonesianBook.title, sourceTitle);
  assert.equal(getDisplayTitle(awkwardTitle), "Apakah Rasulullah Menjadi Mazhabmu?");
  assert.equal(getDisplayTitle(turkishBook), turkishBook.title);
  assert.equal(getDisplayTitle(arabicBook), arabicBook.title);
  assert.equal(
    getDisplayTitle({ title: "12-Shalat Orang Sakit", language: "tr" }),
    "12-Shalat Orang Sakit"
  );
});

test("catalog search includes the polished Indonesian display title", () => {
  const book = books.find((item) => item.title === "104-Al-Lamsu Hukum Sentuhan dalam Fiqih");
  assert.deepEqual(
    filterBooks([book], { query: "Sentuhan dalam Fikih" }).map((item) => item.id),
    [book.id]
  );
});

test("search refreshes cached metadata when the title, category, or folder path changes", () => {
  const cases = [
    { field: "title", value: "Old Title", replacement: "New Title", staleQuery: "old title", newQuery: "new title" },
    { field: "category", value: "Old Category", replacement: "New Category", staleQuery: "old category", newQuery: "new category" },
    { field: "path", value: ["Old Folder"], replacement: ["New Folder"], staleQuery: "old folder", newQuery: "new folder" }
  ];

  for (const { field, value, replacement, staleQuery, newQuery } of cases) {
    const book = {
      id: field,
      title: "Unchanged Title",
      category: "Unchanged Category",
      language: "unknown",
      path: ["Unchanged Folder"]
    };
    book[field] = value;

    assert.deepEqual(filterBooks([book], { query: staleQuery }).map(({ id }) => id), [field]);
    book[field] = replacement;
    assert.deepEqual(filterBooks([book], { query: staleQuery }), []);
    assert.deepEqual(filterBooks([book], { query: newQuery }).map(({ id }) => id), [field]);
  }
});

test("search refreshes the display-title cache when a book's language changes", () => {
  const book = {
    id: "language-change",
    title: "101-Madzhabmu Rasulullah?",
    category: "Koleksi",
    language: "unknown",
    path: ["Kitab"]
  };

  assert.deepEqual(filterBooks([book], { query: "apakah" }).map(({ id }) => id), ["language-change"]);
  book.language = "tr";
  assert.deepEqual(filterBooks([book], { query: "apakah" }), []);
  assert.deepEqual(filterBooks([book], { query: "madzhabmu" }).map(({ id }) => id), ["language-change"]);
});

test("search matches Arabic titles and Turkish titles and folder paths", () => {
  const multilingualBooks = [
    { id: "arabic", title: "مراح لبيد", category: "التفسير", language: "ar", path: ["كتب عربية"] },
    { id: "turkish", title: "Büyük Şafii Fıkhı", category: "Fıkıh", language: "tr", path: ["Türkçe"] }
  ];

  assert.deepEqual(filterBooks(multilingualBooks, { query: "لبيد" }).map(({ id }) => id), ["arabic"]);
  assert.deepEqual(filterBooks(multilingualBooks, { query: "şafii" }).map(({ id }) => id), ["turkish"]);
  assert.deepEqual(filterBooks(multilingualBooks, { query: "türkçe" }).map(({ id }) => id), ["turkish"]);
});

test("title sorting does not call String.localeCompare for every comparison", () => {
  const originalLocaleCompare = String.prototype.localeCompare;
  let localeCompareCalls = 0;
  String.prototype.localeCompare = function (...args) {
    localeCompareCalls += 1;
    return originalLocaleCompare.apply(this, args);
  };

  try {
    filterBooks([
      { id: "10", title: "Kitab 10" },
      { id: "2", title: "Kitab 2" },
      { id: "1", title: "Kitab 1" }
    ]);
  } finally {
    String.prototype.localeCompare = originalLocaleCompare;
  }

  assert.equal(localeCompareCalls, 0);
});

test("search matches titles and categories without case sensitivity", () => {
  assert.deepEqual(
    filterBooks(sampleBooks, { query: "SEJARAH" }).map((book) => book.id),
    ["b"]
  );
});

test("titles with numbers sort by their numeric value", () => {
  const numberedBooks = [
    { id: "10", title: "Bahrul Medid (10)" },
    { id: "2", title: "Bahrul Medid (2)" },
    { id: "1", title: "Bahrul Medid (1)" }
  ];

  assert.deepEqual(
    filterBooks(numberedBooks).map((book) => book.id),
    ["1", "2", "10"]
  );
});

test("search also matches the source folder path", () => {
  assert.deepEqual(
    filterBooks([{ id: "id", title: "Fikih", category: "Agama", path: ["Bahasa Indonesia"] }], { query: "indonesia" }).map((book) => book.id),
    ["id"]
  );
});

test("subject filter returns only books assigned to the selected study field", () => {
  const books = [
    { id: "tafsir", title: "Tafsir", category: "Koleksi", subjectId: "tafsir" },
    { id: "fiqh", title: "Fiqh", category: "Koleksi", subjectId: "fikih-hukum-islam" },
    { id: "review", title: "Unclear title", category: "Koleksi", subjectId: null }
  ];

  assert.deepEqual(
    filterBooks(books, { subjectId: "tafsir" }).map((book) => book.id),
    ["tafsir"]
  );
});

test("needs-review subject filter includes only books without a verified subject", () => {
  const books = [
    { id: "tafsir", title: "Tafsir", category: "Koleksi", subjectId: "tafsir" },
    { id: "review", title: "Unclear title", category: "Koleksi", subjectId: null },
    { id: "missing", title: "Unclassified", category: "Koleksi" }
  ];

  assert.deepEqual(
    filterBooks(books, { subjectId: "needs-review" }).map((book) => book.id),
    ["missing", "review"]
  );
});

test("review filter shows only books awaiting subject confirmation", () => {
  const books = [
    { id: "assigned", title: "Tafsir", category: "Koleksi", subjectId: "tafsir", curationStatus: "classified" },
    { id: "review", title: "Unclear title", category: "Koleksi", subjectId: null, curationStatus: "needs-review" }
  ];

  assert.deepEqual(
    filterBooks(books, { needsReviewOnly: true }).map((book) => book.id),
    ["review"]
  );
});

test("selected subject results are paginated without removing any matching titles", () => {
  const tafsirBooks = filterBooks(books, { subjectId: "tafsir" });
  assert.ok(tafsirBooks.length > 0);
  assert.equal(
    getVisibleBooks(tafsirBooks, { subjectId: "tafsir", page: 4, pageSize: 48 }).length,
    48
  );
  const pageCount = Math.ceil(tafsirBooks.length / 48);
  const lastPage = getVisibleBooks(tafsirBooks, { subjectId: "tafsir", page: pageCount, pageSize: 48 });
  assert.equal(lastPage.length, tafsirBooks.length - (pageCount - 1) * 48);
  assert.equal(
    Array.from({ length: pageCount }, (_, index) =>
      getVisibleBooks(tafsirBooks, { subjectId: "tafsir", page: index + 1, pageSize: 48 }).length
    ).reduce((total, count) => total + count, 0),
    tafsirBooks.length
  );
  assert.equal(getVisibleBooks(books, { page: 1, pageSize: 48 }).length, 48);
});

test("favorites filter only includes saved books", () => {
  assert.deepEqual(
    filterBooks(sampleBooks, { favorites: ["b", "c"], favoritesOnly: true }).map((book) => book.id),
    ["c", "b"]
  );
});

test("title-desc sort orders titles in reverse alphabetical order", () => {
  assert.deepEqual(
    filterBooks(sampleBooks, { sort: "title-desc" }).map((book) => book.id),
    ["b", "a", "c"]
  );
});

test("catalog excludes prohibited subjects and assigns retained books to approved study fields", () => {
  assert.ok(books.every((book) => !excludedCatalogCategories.has(book.category)));
  assert.ok(books.some((book) => book.subjectId === "bahasa-arab"));
  assert.ok(books.some((book) => book.subjectId === "sejarah-tarikh"));
});

test("catalog retains exactly 99 locally hosted books from the reference collection", () => {
  const localBooks = books.filter(({ id }) => id.startsWith("local-"));
  const book = localBooks.find(({ title }) => title === "Büyük İslam Tarihi (İbni Kesir) Cilt 1");

  assert.equal(localBooks.length, 99);
  assert.ok(book);
  assert.equal(book.subjectId, "sejarah-tarikh");
  assert.equal(book.curationStatus, "classified");
  assert.equal(
    book.previewUrl,
    "https://maktabah-kitab-media-third.maktabahkitab.workers.dev/kumpulan-kitab/a442a82e8b48bf09fb5c.pdf"
  );
});

test("catalog preserves the reference review status instead of inventing subject assignments", () => {
  const needsReview = books.filter(({ curationStatus }) => curationStatus === "needs-review");

  assert.equal(books.filter(({ curationStatus }) => curationStatus === "classified").length, 1444);
  assert.equal(needsReview.length, 100);
  assert.ok(needsReview.every((book) => book.subjectId === null));
  assert.ok(needsReview.every((book) => book.previewUrl.startsWith("https://drive.google.com/")));
});

test("excludes every newly prohibited field, including Islam-labeled psychology and education", () => {
  const excludedCategories = [
    "Filsafat",
    "Filsafat Hukum Islam",
    "Ke-Nu-an",
    "Nahdlatul Ulama",
    "Obat Malas Dosis Tinggi",
    "Pendidikan Agama Islam",
    "Pendidikan Islam",
    "Pendidikan Karakter",
    "Sosiologi Agama",
    "Psikologi Islam",
    "Pengantar Ilmu Hukum Tata Negara",
    "Pengembangan Diri, Motivasi",
    "Pengembangan Kurikulum",
    "Bimbingan Konseling",
    "Berpikir Kritis",
    "Metode Penelitian",
    "Moderasi Beragama",
    "Morfologi",
    "Kelas 1",
    "Kelas 12"
  ];

  for (const category of excludedCategories) {
    assert.equal(isExcludedCatalogBook({ title: "Materi umum", category }), true, category);
  }
  assert.equal(isExcludedCatalogBook({ title: "Filsafat Agama", category: "Koleksi Kitab" }), true);
  assert.equal(isExcludedCatalogBook({ title: "Psikologi Ibadah dalam Islam", category: "Koleksi Kitab" }), true);
});

test("retains Arabic sharaf inside the explicitly requested Arabic-language subject", () => {
  assert.equal(
    isExcludedCatalogBook({ title: "Nahwu & Sharaf", category: "Nahwu & Sharaf" }),
    false
  );
});

test("classifies clear source folders into the twelve approved subjects", async () => {
  const taxonomy = await import("../src/catalogTaxonomy.js").catch(() => null);
  assert.ok(taxonomy, "catalogTaxonomy.js must expose the curation behavior");

  const cases = [
    [{ title: "Tafsir Ibnu Katsir", sourcePath: ["Koleksi", "Tafsir"] }, "tafsir"],
    [{ title: "Fiqh Muamalat", sourcePath: ["Koleksi", "Fiqh Muamalat"] }, "fikih-hukum-islam"],
    [{ title: "Mushaf Al-Qur'an", sourcePath: ["Koleksi", "Al-Qur'an"] }, "quran"],
    [{ title: "Ilmu Tajwid", sourcePath: ["Koleksi", "Ilmu Tajwid"] }, "tajwid-qiraat"],
    [{ title: "Ushul Fiqh", sourcePath: ["Koleksi", "Ushul Fiqh"] }, "usul-fikih"],
    [{ title: "Sahih Bukhari", sourcePath: ["Koleksi", "Hadis"] }, "hadis"],
    [{ title: "Ulumul Hadis", sourcePath: ["Koleksi", "Ulumul Hadis"] }, "usul-hadis"],
    [{ title: "Syarah Al-Aqaid", sourcePath: ["Koleksi", "Ilmu Kalam"] }, "aqidah-kalam"],
    [{ title: "Nahwu & Sharaf", sourcePath: ["Koleksi", "Bahasa Arab"] }, "bahasa-arab"],
    [{ title: "Sejarah Islam", sourcePath: ["Koleksi", "Sejarah Islam"] }, "sejarah-tarikh"],
    [{ title: "Ilmu Dakwah", sourcePath: ["Koleksi", "Ilmu Dakwah"] }, "dakwah"],
    [{ title: "Tanya Jawab Agama", sourcePath: ["Koleksi", "Tanya Jawab"] }, "tanya-jawab-islam"],
    [{ title: "Risalah Sufi", sourcePath: ["Koleksi", "Tasawuf"] }, "dakwah"],
    [{ title: "Ilmu Falak", sourcePath: ["Koleksi", "Ilmu Falak"] }, "fikih-hukum-islam"],
    [{ title: "Syarah Al-Waraqat", sourcePath: ["Koleksi", "الاصول"] }, "usul-fikih"],
    [{ title: "Kitab Mantiq", sourcePath: ["Koleksi", "Logika, Mantiq"] }, "aqidah-kalam"]
  ];

  for (const [book, subjectId] of cases) {
    assert.deepEqual(taxonomy.classifyCatalogItem(book), { disposition: "include", subjectId });
  }
});

test("classifies Turkish kitab titles by their clear subject and excludes a general Turkish dictionary", async () => {
  const taxonomy = await import("../src/catalogTaxonomy.js");
  const cases = [
    ["Bahrul Medid 1", "tafsir"],
    ["Büyük İslam Tarihi Cilt 1", "sejarah-tarikh"],
    ["Büyük Şafii Fıkhı 1", "fikih-hukum-islam"],
    ["Camiul Ahkamil Kuran Cilt 1", "fikih-hukum-islam"],
    ["DÜRER TERCÜMESİ", "fikih-hukum-islam"],
    ["Elif cuzu 1", "tajwid-qiraat"],
    ["et-Tibyân Fî Ulûmi_l-Kur_ân-Sabûnî", "quran"],
    ["ESBAB-I NÜZÜL CİLT 1", "tafsir"],
    ["Fikih Kurban", "fikih-hukum-islam"],
    ["Hılyetül Evliya 1", "sejarah-tarikh"],
    ["Hayatüssahabe Cilt 1", "sejarah-tarikh"],
    ["Hülasatül Beyan Cilt 1", "tafsir"],
    ["İhya Tercume Ve Serhi. 01", "dakwah"],
    ["İslamda Helaller ve Haramlar Cilt 1", "fikih-hukum-islam"],
    ["KASİDE-İ BÜRDE", "dakwah"],
    ["Kuduri - Kırık Mana Terceme", "fikih-hukum-islam"],
    ["Mirkatül Vusül Tercümesi", "usul-fikih"],
    ["MOLLA CAM kırık mana", "bahasa-arab"],
    ["Muvatta Cilt 1", "hadis"],
    ["Musdedi-Ahmed", "hadis"],
    ["Nazmul_Feraid_ve_Cem_ul_Fevaid_Maturidiyye_ve_Eş_ariyyedeki_Görüş", "aqidah-kalam"],
    ["Pratik Arapca 1", "bahasa-arab"],
    ["Qur'anic Text", "quran"],
    ["Ruhul Beyan 1", "tafsir"],
    ["Selâmet_Yolları_Buluğu_l_Merâm_Şerhi_Ahmed_Davudoğlu_Cilt_1", "hadis"],
    ["Şerhu_l Akaid Tercümesi", "aqidah-kalam"],
    ["Şuabul İman Cilt 1", "hadis"],
    ["Sünen-i Ebu Davud", "hadis"],
    ["Sohbetler kitabı", "dakwah"],
    ["Panduan Qurban", "fikih-hukum-islam"]
  ];

  for (const [title, subjectId] of cases) {
    assert.deepEqual(
      taxonomy.classifyCatalogItem({ title, sourcePath: ["KUMPULAN KITAP"] }),
      { disposition: "include", subjectId },
      title
    );
  }
  assert.deepEqual(
    taxonomy.classifyCatalogItem({ title: "Kamus Turki enson", sourcePath: ["KUMPULAN KITAP"] }),
    { disposition: "exclude", reason: "prohibited-subject" }
  );
});

test("a clear title takes precedence over a broad parent folder subject", async () => {
  const taxonomy = await import("../src/catalogTaxonomy.js");

  assert.deepEqual(
    taxonomy.classifyCatalogItem({
      title: "10-Sejarah Pembentukan Kalender Hijriyah",
      sourcePath: ["Kumpulan Ebook Ilmu PDF", "Ilmu Fikih"]
    }),
    { disposition: "include", subjectId: "sejarah-tarikh" }
  );
});

test("marks uncertain subject titles for review and excludes prohibited categories", async () => {
  const taxonomy = await import("../src/catalogTaxonomy.js").catch(() => null);
  assert.ok(taxonomy, "catalogTaxonomy.js must expose the curation behavior");
  assert.deepEqual(
    taxonomy.classifyCatalogItem({ title: "Mevarid", sourcePath: ["KUMPULAN KITAP"] }),
    { disposition: "review", subjectId: null }
  );
  assert.deepEqual(
    taxonomy.classifyCatalogItem({ title: "Psikologi Islam", sourcePath: ["Koleksi", "Psikologi Islam"] }),
    { disposition: "exclude", reason: "prohibited-subject" }
  );
});

test("curates books with subject status while preserving source metadata and duplicate titles", async () => {
  const taxonomy = await import("../src/catalogTaxonomy.js");
  assert.equal(typeof taxonomy.curateCatalogBooks, "function");
  const source = [
    { id: "one", title: "Tafsir Ibnu Katsir", category: "Tafsir", path: ["Koleksi", "Tafsir", "Tafsir Ibnu Katsir"] },
    { id: "two", title: "Tafsir Ibnu Katsir", category: "Tafsir", path: ["Koleksi", "Tafsir", "Tafsir Ibnu Katsir"] },
    { id: "three", title: "Mevarid", category: "Koleksi Kitab", path: ["Koleksi", "Koleksi Kitab", "Mevarid"] },
    { id: "four", title: "Psikologi Islam", category: "Psikologi Islam", path: ["Koleksi", "Psikologi Islam", "Psikologi Islam"] },
    { id: "five", title: "Qaidah Baghdadiyah", category: "Ilmu Tajwid", path: ["Qaidah Baghdadiyah"] }
  ];

  const result = taxonomy.curateCatalogBooks(source);

  assert.deepEqual(
    result.map(({ id, subjectId, curationStatus }) => ({ id, subjectId, curationStatus })),
    [
      { id: "one", subjectId: "tafsir", curationStatus: "classified" },
      { id: "two", subjectId: "tafsir", curationStatus: "classified" },
      { id: "three", subjectId: null, curationStatus: "needs-review" },
      { id: "five", subjectId: "tajwid-qiraat", curationStatus: "classified" }
    ]
  );
  assert.equal(result[0].category, "Tafsir");
  assert.deepEqual(result[0].path, source[0].path);
  assert.equal(source.length, 5);
});

test("checked-in catalog excludes every prohibited field", () => {
  assert.equal(books.length, 1544);
  assert.ok(books.every((book) => !isExcludedCatalogBook(book)));
  assert.ok(!books.some((book) => book.title === "Metodologi Penelitian Hukum Keluarga"));
});

test("restored native catalog volumes open their mapped Drive PDFs", () => {
  const nativeBooks = books.filter(({ id }) => id.startsWith("kitab_"));
  assert.equal(nativeBooks.length, 88);

  const tabari = nativeBooks.find(({ id }) => id === "kitab_192");
  assert.ok(tabari);
  assert.match(tabari.sourceUrl, /^https:\/\/drive\.google\.com\/file\/d\/[^/]+\/view$/u);
  assert.match(tabari.previewUrl, /^https:\/\/drive\.google\.com\/file\/d\/[^/]+\/preview$/u);
  assert.match(tabari.downloadUrl, /^https:\/\/drive\.google\.com\/uc\?export=download&id=/u);
});

test("each listed book has a unique ID and source-appropriate preview/download URLs", () => {
  assert.equal(new Set(books.map((book) => book.id)).size, books.length);
  for (const book of books) {
    if (book.mediaKey) {
      const sourceUrl = `https://maktabah-kitab-media-third.maktabahkitab.workers.dev/${book.mediaKey}`;
      assert.match(book.id, /^local-[a-f0-9]{20}$/);
      assert.equal(book.sourceUrl, sourceUrl);
      assert.equal(book.previewUrl, sourceUrl);
      assert.equal(book.downloadUrl, `${sourceUrl}?download=1`);
      assert.ok(Number.isInteger(book.bytes) && book.bytes > 0);
      assert.match(book.md5, /^[a-f0-9]{32}$/);
      continue;
    }

    assert.match(book.sourceUrl, /^https:\/\/drive\.google\.com\/(?:file\/d\/[^/]+\/view|drive\/folders\/[^?]+)\?usp=drive_link|^https:\/\/drive\.google\.com\/file\/d\/[^/]+\/view/u);
    assert.match(book.previewUrl, /^https:\/\/drive\.google\.com\//u);
    assert.match(book.downloadUrl, /^https:\/\/drive\.google\.com\//u);
  }
});

test("catalog excludes promotional entries and normalizes displayed titles", () => {
  assert.ok(books.every((book) => !isNonBookEntry(book.title, book.path.slice(0, -1))));
  assert.ok(books.every((book) => book.title === normalizeBookTitle(book.title)));
});
