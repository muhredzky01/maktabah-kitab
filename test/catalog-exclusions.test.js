import assert from "node:assert/strict";
import test from "node:test";
import {
  excludedCatalogCategories,
  filterCatalogBooks,
  isExcludedCatalogBook,
  isExcludedCatalogCategory
} from "../src/catalogExclusions.js";

const categoryCounts = [
  ["Bahasa Indonesia", 27],
  ["Bahasa Inggris", 12],
  ["Bahasa Tubuh", 4],
  ["Membaca Bahasa Tubuh", 4],
  ["Linguistik", 9],
  ["Fonologi", 4],
  ["Pragmatik", 3],
  ["Semantik", 5],
  ["Sintaksis", 3],
  ["Sastra", 13],
  ["Literasi", 39],
  ["Ilmu Komunikasi", 10],
  ["Antropologi", 24],
  ["Filsafat Umum", 6],
  ["Gender", 13],
  ["Hak Asasi dan Manusia", 12],
  ["Ilmu Politik", 9],
  ["Kosmologi", 4],
  ["Manusia", 15],
  ["Sosiologi", 28],
  ["Kamus Sejarah Indonesia", 2],
  ["Sejarah Dunia", 2],
  ["Sejarah Indonesia", 13],
  ["Sejarah Nasional Indonesia", 6],
  ["Digital Marketing", 24],
  ["Etika Bisnis", 6],
  ["Etika Profesi", 26],
  ["Ilmu Ekonomi", 24],
  ["Ilmu Manajemen", 8],
  ["Kewirausahaan", 40],
  ["Manajemen Bisnis", 7],
  ["Manajemen Keuangan", 17],
  ["Manajemen Operasional", 8],
  ["Manajemen Organisasi", 6],
  ["Manajemen Pemasaran", 13],
  ["Manajemen Perbankan", 7],
  ["Manajemen SDM", 25],
  ["Hukum Perdata", 8],
  ["Hukum Pidana", 17],
  ["Hukum Tata Negara", 6],
  ["Ilmu Hukum", 27],
  ["Pancasila dan Kewarganegaraan", 33],
  ["Belajar dan Mengajar", 25],
  ["Evaluasi Pembelajaran", 18],
  ["Evaluasi Pendidikan", 13],
  ["Strategi Pembelajaran", 42],
  ["Ilmu Perikanan", 30],
  ["Ilmu Pertanian", 60],
  ["Ilmu Peternakan", 30],
  ["Pengobatan", 9],
  ["Tanaman Berkhasiat Obat di Indonesia", 3],
  ["Tanaman Obat", 7],
  ["Tanaman Obat Indonesia", 3],
  ["Tanaman Obat Keluarga", 3],
  ["Tanaman Obat Tradisional", 3]
];

test("excludes the exact 55 approved categories and their 815 indexed books", () => {
  assert.equal(excludedCatalogCategories.size, 55);
  assert.deepEqual(
    [...excludedCatalogCategories].sort(),
    categoryCounts.map(([category]) => category).sort()
  );
  assert.equal(categoryCounts.reduce((sum, [, count]) => sum + count, 0), 815);
});

test("matches category names case-insensitively without matching substrings", () => {
  assert.equal(isExcludedCatalogCategory("bAhAsA iNdOnEsIa"), true);
  assert.equal(isExcludedCatalogCategory("Bahasa Indonesia Islam"), false);
  assert.equal(isExcludedCatalogCategory(""), false);
});

test("filters excluded books without mutating the input or removing retained categories", () => {
  const books = [
    { id: "removed", category: "Bahasa Indonesia" },
    { id: "arabic", category: "Bahasa Arab" },
    { id: "islamic", category: "Ekonomi Syari'ah" },
    { id: "psychology", category: "Psikologi Islam" },
    { id: "history", category: "Sejarah Islam" }
  ];

  const filtered = filterCatalogBooks(books);

  assert.deepEqual(filtered.map((book) => book.id), ["arabic", "islamic", "history"]);
  assert.equal(books.length, 5);
  assert.notEqual(filtered, books);
});

test("excludes only the exact Kelas 1 through Kelas 12 category names", () => {
  for (let grade = 1; grade <= 12; grade += 1) {
    assert.equal(isExcludedCatalogBook({ category: `Kelas ${grade}`, title: "Any title" }), true);
  }

  for (const category of ["Kelas 13", "Kelas 1 IPA"]) {
    assert.equal(isExcludedCatalogBook({ category, title: "Any title" }), false);
  }
  assert.equal(isExcludedCatalogBook({ category: "Ke-Nu-an", title: "Any title" }), true);
});

test("excludes prohibited philosophy and psychology even when a title mentions Islam", () => {
  assert.equal(isExcludedCatalogBook({ category: "Filsafat", title: "Filsafat Barat Abad 21" }), true);
  assert.equal(isExcludedCatalogBook({ category: "Filsafat", title: "Panduan Filsafat Barat Abad 21" }), true);
  assert.equal(isExcludedCatalogBook({ category: "Filsafat", title: "Filsafat Agama" }), true);
  assert.equal(isExcludedCatalogBook({ category: "Psikologi", title: "Psikologi Ibadah dalam Islam" }), true);
  assert.equal(isExcludedCatalogBook({ category: "Filsafat Ilmu", title: "Filsafat Ilmu dan Ilmu Keislaman" }), true);
  assert.equal(isExcludedCatalogBook({ category: "Logika, Mantiq", title: "History Of Western Philosophy" }), true);
});

test("excludes reviewed secular titles and retains titles explicitly tied to Islam", () => {
  for (const [category, title] of [
    ["Filsafat", "Dunia Sophie"],
    ["Metode Penelitian", "Metodologi Penelitian Biologi"],
    ["Bimbingan Konseling", "Bimbingan Konseling Keluarga dan Remaja"],
    ["Psikologi Perkembangan", "Psikologi Perkembangan Anak dan Remaja"]
  ]) {
    assert.equal(isExcludedCatalogBook({ category, title }), true, `${title} should be excluded`);
  }
  assert.equal(
    isExcludedCatalogBook({
      category: "Hukum Keluarga Islam",
      title: "Metodologi Penelitian Hukum Keluarga"
    }),
    true
  );

  for (const [category, title] of [
    ["Ilmu Parenting", "Belajar Parenting Anak dari Lukman Al Hakim"],
    ["Pendidikan Karakter", "Pendidikan Karakter Berbasis Tauhid"],
    ["Pendidikan Karakter", "Pendidikan Karakter Berbasis Wahyu"],
    ["Psikologi", "Psikologi Kebersyukuran"],
    ["Psikologi Pendidikan", "Psikologi Pendidikan, Perspektif Barat dan Timur"],
    ["Filsafat", "Filsafat Agama"]
  ]) {
    const shouldRemain = title === "Belajar Parenting Anak dari Lukman Al Hakim";
    assert.equal(isExcludedCatalogBook({ category, title }), !shouldRemain, `${title} classification`);
  }
});

test("filters Kelas entries and curated titles without mutating the input", () => {
  const books = [
    { id: "school", title: "Buku Sekolah", category: "Kelas 1" },
    { id: "general-philosophy", title: "Filsafat Barat Abad 21", category: "Filsafat" },
    { id: "ambiguous", title: "Filsafat Agama", category: "Filsafat" },
    { id: "islamic", title: "Psikologi Ibadah dalam Islam", category: "Psikologi" }
  ];

  assert.deepEqual(filterCatalogBooks(books).map(({ id }) => id), []);
  assert.equal(books.length, 4);
});
