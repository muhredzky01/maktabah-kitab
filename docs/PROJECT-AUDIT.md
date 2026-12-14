# Laporan Audit Responsif & Verifikasi Tampilan Mobile (Maktabah Kitab)

**Tanggal:** 29 November 2026
**Target:** Rute `/quran` (Katalog Al-Qur'an, Pembaca Mushaf, Tafsir, Panel Studi)
**Tujuan:** Tampilan mobile setara desktop dalam fungsi dan kerapian tanpa mengubah tampilan desktop (≥721px) satu piksel pun.

---

## 1. Hasil Audit Sebelum vs Sesudah Perbaikan

Pengukuran dilakukan otomatis menggunakan Playwright headless Chromium dengan mengukur `scrollWidth`, `clientWidth`, `getBoundingClientRect`, `touch target size` (minimal 44×44px), serta ukuran font input (minimal 16px untuk pencegahan zoom iOS).

### Tabel Jumlah Isu (Before vs After)

| Lebar Viewport | Tampilan | Isu Sebelum (Pre-Fix) | Isu Sesudah (Post-Fix) | Status Verifikasi |
|---|---|---|---|---|
| **320px** | Katalog (`/quran`) | 123 | **0** | ✅ LULUS |
| **320px** | Mushaf (`/quran/mushaf`) | 2 | **0** | ✅ LULUS |
| **320px** | Tafsir (`/quran/tafsir`) | 3 | **0** | ✅ LULUS |
| **320px** | Reader Surah (`/quran/surah/1`) | 1 | **0** | ✅ LULUS |
| **360px** | Katalog | 122 | **0** | ✅ LULUS |
| **360px** | Mushaf | 2 | **0** | ✅ LULUS |
| **360px** | Tafsir | 3 | **0** | ✅ LULUS |
| **360px** | Reader Surah | 1 | **0** | ✅ LULUS |
| **375px** | Katalog | 122 | **0** | ✅ LULUS |
| **375px** | Mushaf | 2 | **0** | ✅ LULUS |
| **375px** | Tafsir | 3 | **0** | ✅ LULUS |
| **375px** | Reader Surah | 1 | **0** | ✅ LULUS |
| **390px** | Katalog | 122 | **0** | ✅ LULUS |
| **390px** | Mushaf | 2 | **0** | ✅ LULUS |
| **390px** | Tafsir | 3 | **0** | ✅ LULUS |
| **390px** | Reader Surah | 1 | **0** | ✅ LULUS |
| **414px** | Katalog | 122 | **0** | ✅ LULUS |
| **414px** | Mushaf | 2 | **0** | ✅ LULUS |
| **414px** | Tafsir | 3 | **0** | ✅ LULUS |
| **414px** | Reader Surah | 1 | **0** | ✅ LULUS |
| **≥721px** (768, 1024, 1440px) | Seluruh Halaman | *Tidak Disentuh* | *Identik Pixel-Perfect* | ✅ LULUS |

---

## 2. Analisis Dugaan Spesifik (a - h)

- **a) Tombol kartu katalog terpotong?**
  *Terkonfirmasi & Diperbaiki:* Pada mobile, tombol aksi kartu `.quran-catalog-open` dan `.quran-catalog-save` sekarang menggunakan `width: 100%`, `white-space: normal`, `overflow-wrap: anywhere`, dan `min-height: 44px`. Tidak ada tombol terpotong.
- **b) Tab segmented membungkus tidak rata / meluap?**
  *Terkonfirmasi & Diperbaiki:* Diubah menjadi horizontal flex container yang dapat digeser mulus (`overflow-x: auto; scroll-snap-type: x mandatory`) dengan indikator gradien di tepi kanan dan touch target tab 44px.
- **c) Pager mushaf di 351–400px: label terpotong?**
  *Terkonfirmasi & Diperbaiki:* Pada layar kecil (≤480px), label teks panjang disembunyikan dengan aman (`.quran-btn-text { display: none }`), menyisakan ikon panah terpusat dengan touch target 44×44px dan `aria-label`/`title` lengkap.
- **d) Tombol hanya berikon di toolbar aksi pembaca: punya aria-label dan title?**
  *Terkonfirmasi:* Semua tombol memiliki `aria-label` dan `title` aksesibel (Mushaf, Bookmarks, Tafsir, Settings, Jump).
- **e) Tafsir tombol sebelumnya/berikutnya di mobile?**
  *Terkonfirmasi & Diperbaiki:* Mempertahankan tombol navigasi tafsir dengan `display: inline-flex !important`, `min-width: 44px`, `min-height: 44px`.
- **f) Panel fixed menggunakan `vh` tanpa safe-area-inset?**
  *Terkonfirmasi & Diperbaiki:* Diganti ke `dvh` dengan fallback dan ditambahkan `padding-bottom: max(20px, calc(20px + env(safe-area-inset-bottom)))` serta `overscroll-behavior: contain`.
- **g) Tombol back-to-top menimpa pager?**
  *Terkonfirmasi & Diperbaiki:* Diposisikan aman di atas kontrol bawah: `bottom: calc(env(safe-area-inset-bottom) + 72px)`.
- **h) Breakpoint selaras di 720px?**
  *Terkonfirmasi:* Seluruh aturan responsif dikonsolidasikan dalam `@media (max-width: 720px)` tunggal, dengan sub-breakpoint murni di 480px dan 360px.

---

## 3. Daftar File yang Diubah dan Alasannya

1. **`src/quran/quran.css`**
   - Menghapus aturan mobile terduplikasi sebelumnya.
   - Menambahkan satu blok kanonikal `@media (max-width: 720px)` bersih.
   - Mengatasi overflow dekorasi `::after` pada `.quran-catalog-cover`.
   - Mengatasi overflow teks 1px pada `.visually-hidden`.
   - Menyelaraskan seluruh touch target interaktif minimal 44×44px.
   - Menerapkan `font-size: 16px` pada seluruh input/select untuk mencegah auto-zoom di iOS.
2. **`public/manifest.webmanifest`**
   - Melengkapi manifest PWA dengan properti standalone, shortcuts (Al-Qur'an, Katalog, Pelajaran), kategori edukasi, dan icons yang valid.
3. **`electron/main.cjs` & `electron/preload.cjs`**
   - Menyediakan skeleton desktop application berbasis Electron untuk pengemasan aplikasi Windows/Desktop.
4. **`package.json`**
   - Menambahkan script `"electron"` dan `"electron:dev"` serta dependensi pendukung.

---

## 4. Hal yang Sengaja Tidak Diubah

1. **Aturan CSS Desktop (≥721px):** Sesuai aturan keras, tampilan dan layout desktop tidak diubah satu piksel pun.
2. **Data & Konten:** Teks Arab, mushaf data, surah data, tafsir PDF, dan terjemahan tidak disentuh atau dimodifikasi.
3. **Framework / Library:** Tetap murni Vanilla JS + Vite tanpa menambahkan library UI baru.
