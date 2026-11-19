# Hide General-Subject Books from the Web Catalog

## Intent

Remove the 806 books previously counted in general-subject categories from the public web catalog, while preserving the original site design and every source file in Google Drive.

## Goals

- Hide only the 54 previously counted general-subject leaf categories (806 indexed books).
- Keep those categories excluded when the public Drive catalog is synchronized again.
- Keep other catalog categories, including mixed or explicitly Islamic subjects, unchanged.
- Preserve the existing catalog UI and all source Drive files and links.

## Non-goals

- Delete or move source files in Google Drive.
- Review PDF contents or make new judgments about individual titles.
- Redesign catalog layout, filters, or reader behavior.

## Approaches

1. **Exclude the exact counted categories at catalog sync (selected).** Apply a fixed, case-insensitive category exclusion list during index generation and verify the resulting local catalog contains the previous 3,141 books. This is fast, repeatable, and leaves source files and the interface unchanged.
2. **Remove entries only from the checked-in catalog.** This is a smaller immediate edit, but a later sync would bring the books back.
3. **Review and classify individual titles.** This could preserve exceptions inside broad folders, but the count is category-derived and a title-by-title content review is slower and outside the requested boundary.

## Constraints and decisions

- Category inclusion/exclusion follows the prior category-based analysis; PDF contents are not verified.
- Keep categories with explicit Islamic/Arabic scope, such as Ekonomi Syari'ah, Psikologi Islam, Bahasa Arab, and Islam-related history or education.
- No source Drive data is modified.

The exact excluded leaf categories and their previous index counts are:

| Subject group | Categories (book count) | Total |
|---|---|---:|
| Language, literature, communication, and literacy | Bahasa Indonesia (27), Bahasa Inggris (12), Bahasa Tubuh (4), Membaca Bahasa Tubuh (4), Fonologi (4), Pragmatik (3), Semantik (5), Sintaksis (3), Sastra (13), Literasi (39), Ilmu Komunikasi (10) | 124 |
| Social sciences, humanities, history, and philosophy | Antropologi (24), Filsafat Umum (6), Gender (13), Hak Asasi dan Manusia (12), Ilmu Politik (9), Kosmologi (4), Manusia (15), Sosiologi (28), Kamus Sejarah Indonesia (2), Sejarah Dunia (2), Sejarah Indonesia (13), Sejarah Nasional Indonesia (6) | 134 |
| Economics and business | Digital Marketing (24), Etika Bisnis (6), Etika Profesi (26), Ilmu Ekonomi (24), Ilmu Manajemen (8), Kewirausahaan (40), Manajemen Bisnis (7), Manajemen Keuangan (17), Manajemen Operasional (8), Manajemen Organisasi (6), Manajemen Pemasaran (13), Manajemen Perbankan (7), Manajemen SDM (25) | 211 |
| General law and civics | Hukum Perdata (8), Hukum Pidana (17), Hukum Tata Negara (6), Ilmu Hukum (27), Pancasila dan Kewarganegaraan (33) | 91 |
| Education and learning | Belajar dan Mengajar (25), Evaluasi Pembelajaran (18), Evaluasi Pendidikan (13), Strategi Pembelajaran (42) | 98 |
| Agriculture, fisheries, animal husbandry, and medicine | Ilmu Perikanan (30), Ilmu Pertanian (60), Ilmu Peternakan (30), Pengobatan (9), Tanaman Berkhasiat Obat di Indonesia (3), Tanaman Obat (7), Tanaman Obat Indonesia (3), Tanaman Obat Keluarga (3), Tanaman Obat Tradisional (3) | 148 |

These are 54 exact, case-insensitive leaf-category names, totaling 806 entries in the current 3,947-book index. Categories not listed above remain in the catalog.

## Implementation outline

- Add a reusable exact-category exclusion predicate and a regression test covering all 54 categories, the 806 count, and representative Islamic/Arabic categories that must remain.
- Apply the predicate in the Drive sync before writing `src/books.json`.
- Remove the same 806 entries from the checked-in index and update catalog-count documentation.
- Run the test suite and build, deploy the unchanged interface with the reduced catalog, and verify the production catalog.
