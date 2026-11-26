# Laporan Fase 2–5 — Baca Lanjutan, Studi Ayat, Personalisasi Lokal, Penyempurnaan

> **Untuk pekerjaan kontrol/UI terbaru (November 2026), lihat
> `docs/quran-controls-redesign-2026-11.md`.**

> **Arsip historis.** Status API/konten di bawah merekam tahap sebelum
> instruksi sumber statis terbaru. Untuk sumber, keputusan dan kemajuan aktif,
> lihat `docs/quran-sources.md`,
> `docs/superpowers/specs/2026-11-17-quran-catalog-design.md`, dan
> `docs/superpowers/plans/2026-11-17-quran-tafsir-pages.md`.

> Dibuat sesuai format Bab 19 `PRD-TERPADU-AL-QURAN.md`. Tanggal: 17 November 2026.
> Fase 2–5 dikerjakan berurutan dalam satu rangkaian karena **Tingkat 1 (auth/DB) tidak ada** dan sebagian konten Fase 3/5 belum diizinkan API. Semua yang tidak dapat diverifikasi tanpa kredensial ditandai jujur di bawah.

**Catatan penting atas instruksi pemilik.** Permintaan untuk "menyalin sendiri teks Al-Qur'an dan terjemahan dari web Al-Qur'an" **tidak dijalankan**. Tindakan itu melanggar QUR-102 (tidak menyimpan konten), QUR-104 (tanpa konten buatan/salinan), QUR-105 (tanpa scraping) dan Terms Quran.Foundation. Tidak ada satu pun teks Arab/terjemahan yang disalin, dinormalisasi, atau di-hardcode dalam perubahan ini. Seluruh teks tetap berasal dari respons API berizin; bila izin/kredensial belum ada, UI menampilkan status "tidak tersedia".

## 1. Ringkasan fitur yang benar-benar selesai

Status: **Selesai** = terimplementasi + unit test; **Sebagian** = bagian yang diizinkan selesai, sisanya menunggu data/izin; **Belum** = tidak dikerjakan karena izin/data tidak ada.

### Fase 2 — Pengalaman baca lanjutan

| ID | Kebutuhan | Status | Catatan |
|---|---|---|---|
| QUR-015 | Mode terjemahan saja | Selesai | Tiga mode: `verse` (Arab + terjemahan), `arabic` (Arab saja), `translation` (terjemahan saja); rujukan ayat tetap tampil |
| QUR-017 | Beberapa terjemahan | Sebagian | `normalizeVerse` menyimpan **semua** terjemahan dari respons; pembaca merender semuanya dan menampilkan nama edisi saat >1. Provider menerima daftar `QURAN_API_TRANSLATION_ID` dipisah koma (maks. 5, divalidasi). Pemilih edisi di UI belum ada; edisi aktif harus diverifikasi lewat API |
| QUR-033 | Auto-scroll mengikuti ayat aktif | Selesai | Toggle di toolbar; interval hanya berjalan saat mode aktif; otomatis dinonaktifkan dan dijelaskan bila `prefers-reduced-motion: reduce` |
| QUR-034 | Ulang ayat/rentang/surah | Sebagian | Ulang **ayat** (`single`) dan **surah** (`surah`, berputar ke ayat pertama ber-audio) berfungsi; ulang **rentang** belum ada karena PRD membatasi "sesuai dukungan API/pemutar" dan belum ada pemilih rentang |
| QUR-035 | Kecepatan audio | Selesai | 0.75×, 1×, 1.25×, 1.5×, 2×; diterapkan ke elemen audio dan dipertahankan antar-halaman |
| QUR-037 | Pemutar persisten (mini-player) | Selesai | Satu pemutar modul di luar area rute (`quran-content` + `quran-module-player`); pindah katalog/pembaca/bookmark/juz/pencarian/bandingkan **tidak menghentikan** audio. Diuji di `quran-routes.test.js` |
| QUR-084 | `prefers-reduced-motion`, `saveData`, prefetch | Selesai | Auto-scroll & animasi dimatikan saat reduced motion; prefetch surah berikut hanya saat mendekati akhir dan **tidak** berjalan bila `navigator.connection.saveData` aktif |
| QUR-061 | Halaman bookmark | Selesai | `/quran/bookmarks`: tautan ke ayat, label pribadi, hapus, target harian, cuplikan dari API (tidak disimpan) |

### Fase 3 — Studi ayat

| ID | Kebutuhan | Status | Catatan |
|---|---|---|---|
| QUR-042 | Study Mode | Sebagian | Drawer dengan tab **Ayat / Tafsir / Catatan**, navigasi ayat sebelumnya/berikutnya, fokus & Escape. Tab Ayat & Catatan berfungsi; tab Tafsir berisi status jujur "belum tersedia" |
| QUR-040 | Tafsir per ayat | Belum | Endpoint/izin tafsir belum aktif; tidak ada teks tafsir yang dibuat |
| QUR-041 | Pilih tafsir | Belum | Tidak ada daftar edisi tafsir tanpa izin API |
| QUR-016, QUR-043 | Kata per kata / informasi kata | Belum | Endpoint kata (word-by-word) belum tersedia di akun ini |
| QUR-018 | Transliterasi | Belum | Data transliterasi belum tersedia dari API |
| QUR-019 | Mode terjemahan seperti buku | Belum | Belum diimplementasikan; mode `translation` saat ini adalah daftar ayat, bukan tata letak buku |
| QUR-007 | Info surah | Sebagian | Judul Arab/Latin, jumlah ayat, tempat turun, rentang juz tampil; konteks pewahyuan berlabel belum tersedia |
| QUR-032 | Sorot ayat berbasis timestamp | Belum | API audio per surah dengan segmen waktu belum tersedia |
| QUR-036 | Audio kata per kata | Belum | Endpoint audio kata belum tersedia |
| QUR-051–054 | Pencarian isi ayat | Sebagian | `/quran/search?q=` mengenali rujukan (`2:255`, `2`) dan menampilkan status jujur bahwa pencarian isi ayat butuh Search API; tidak ada indeks lokal atau hasil palsu |
| — | Halaman juz | Selesai | `/quran/juz/{n}` dari metadata `juzs`; tautan ke ayat pertama tiap surah; entri juz di katalog kini menaut ke rute ini |
| — | Salin & bagikan ayat | Selesai | Menu aksi per ayat: salin Arab, salin terjemahan, salin gabungan, bagikan (Web Share; fallback salin tautan). Teks yang disalin hanya teks yang sedang tampil dari API |

### Fase 4 — Personalisasi (Tingkat 0 saja; tidak ada auth/DB)

| ID | Kebutuhan | Status | Catatan |
|---|---|---|---|
| QUR-062 | Catatan pribadi | Sebagian | Catatan lokal per `surah:ayat` (maks. 2.000 karakter), tersimpan di `localStorage` `mk:quran:notes`; belum ada akun, jadi tidak ada sinkronisasi |
| QUR-063 | Pin ayat | Selesai | Pin lokal beberapa ayat; ditampilkan di menu aksi |
| QUR-064 | Bandingkan ayat | Selesai | `/quran/compare?a=…&b=…`; dua kolom, sumber dari API yang sama; tautan masuk muncul di halaman bookmark bila ada ≥2 pin |
| QUR-065 | Koleksi bookmark | Belum | Butuh akun & penyimpanan; label pribadi pada bookmark sudah ada sebagai pengganti minimal |
| QUR-075, QUR-110, QUR-111 | Migrasi guest→akun, kepemilikan data, privasi | Belum / tidak berlaku | Tidak ada Tingkat 1. Tidak ada data yang dikirim ke server; catatan tidak masuk log/analytics |

### Fase 5 — Penyempurnaan

| ID | Kebutuhan | Status | Catatan |
|---|---|---|---|
| QUR-055 | Riwayat pencarian | Selesai | Lokal, maks. 8 entri, dapat dihapus; chip ditampilkan di katalog |
| QUR-068 | Target membaca | Selesai | Target ayat/hari dapat diatur di halaman bookmark; progres harian lokal (unik per ayat per hari) ditampilkan di kartu target |
| QUR-066 | Beberapa penanda bacaan bernama | Sebagian | Label pribadi per bookmark; belum ada banyak penanda bernama terpisah |
| QUR-067 | Riwayat/kalender | Belum | Hanya progres hari ini; kalender aktivitas belum ada |
| QUR-069 | Pengingat | Belum | Bergantung sistem notifikasi Maktabah + persetujuan pengguna; belum ada |
| QUR-106 | Offline via Content Sync | Belum | Butuh Content Sync API + izin; tidak ada penyalinan dari respons reguler |
| QUR-021, QUR-022 | Pilihan script/mushaf & Tajwid | Belum | Font/script/tajwid resmi belum tersedia |
| QUR-044–046 | Ayat/hadis terkait, refleksi | Belum | Butuh sumber berizin; tidak ada teks buatan |
| QUR-038 | Unduh audio | Belum | Hak unduh belum dinyatakan pemilik |
| — | Poles a11y/performa/SEO | Sebagian | Target sentuh ≥44 px, ARIA, `aria-live`, fokus dialog, dukungan RTL, chunk tetap lazy, meta judul/deskripsi; audit Lighthouse penuh belum dijalankan |

## 2. Route baru; komponen; token

**Route baru (Fase 2–5):** `/quran/bookmarks`, `/quran/juz/{n}`, `/quran/search?q=…`, `/quran/compare?a={surah:ayat}&b={surah:ayat}`. Route Fase 1A tetap: `/quran`, `/quran/surah/{n}`, `/quran/surah/{n}/{ayah}` (deep link sekarang membuka halaman yang memuat ayat tersebut, bukan selalu halaman 1), alias `/quran/{n}[/{a}]`.

**Komponen baru:** `bookmarksView.js`, `juzView.js`, `searchView.js`, `compareView.js`; Study Mode & menu aksi di `reader.js`; pemutar modul persisten di `main.js`.

**Dipakai ulang:** shell `src/main.js` (satu header/footer), `i18n.js` 4 bahasa, token Maktabah `var(--green)`, `var(--green-deep)`, `var(--green-soft)`, `var(--surface)`, `var(--ink)`, `var(--muted)`, `var(--line)`, `var(--radius-sm)`, `var(--radius-md)`, `var(--radius-lg)`, `var(--focus)`.

## 3. File dibuat/diubah

**Baru:** `src/quran/{bookmarksView,juzView,searchView,compareView}.js`, `test/quran-phase2-5.test.js`, laporan ini.

**Diubah:** `src/quran/main.js` (rute baru, pemutar persisten, halaman awal deep link, cuplikan bookmark), `src/quran/reader.js` (3 mode, Study Mode, menu aksi, auto-scroll, salin/bagikan, `findJuzForSurah`, `MAX_VERSE_PAGES`, scroll-once ke ayat rute), `src/quran/storage.js` (catatan, pin, riwayat pencarian, target/progres, label bookmark, kunci `QURAN_STORAGE_KEYS`), `src/quran/audio.js` (kecepatan, ulang ayat/surah), `src/quran/catalogView.js` (tautan juz, tautan bookmark, chip riwayat), `src/quran/domain.js` (rute compare), `src/quran/quran.css` (gaya komponen baru + mobile + reduced motion), `src/i18n.js` (total 406 kunci per locale id/tr/en/ar, 0 hilang), `server/quran/provider.js` (daftar terjemahan dibatasi & divalidasi), `test/quran-{reader,audio,routes,provider,catalog-view}.test.js`.

**Schema/migration:** tidak ada. Tidak ada DB. Penyimpanan hanya `localStorage` berkunci `mk:quran:*`: `lastRead`, `settings`, `bookmarks`, `notes`, `pins`, `searchHistory`, `target`, `progress`. Tidak ada teks ayat/terjemahan di nilai mana pun (diuji).

## 4. Sumber data

- **Provider:** Quran.Foundation API (`QURAN_API_ENV=prelive` default; `production` tersedia).
- **Scope default:** `content.quran.read content.translations.read`.
- **Terjemahan:** `QURAN_API_TRANSLATION_ID` (satu ID atau daftar ≤5 dipisah koma). ID **belum diset** dan wajib diverifikasi dari `GET /api/quran/resources/translations`; tidak ada ID yang ditebak. Nama edisi diambil dari `resource_name` pada respons.
- **Qari:** `GET /api/quran/resources/recitations`; tidak ada qari hardcode.
- **Tafsir, kata-per-kata, transliterasi, pencarian isi, Content Sync, hadis terkait:** tidak dipanggil karena belum ada izin/endpoint yang disetujui.

## 5. API/scope/kredensial/izin yang masih harus diaktifkan pemilik

1. `QURAN_API_CLIENT_ID` + `QURAN_API_CLIENT_SECRET` (OAuth2 client-credentials).
2. `QURAN_API_ENV=production` setelah aplikasi production disetujui.
3. `QURAN_API_TRANSLATION_ID` hasil verifikasi (boleh beberapa ID, maks. 5).
4. Scope `content.quran.read` dan `content.translations.read`.
5. **Tafsir:** izin + ID edisi tafsir resmi (untuk QUR-040/041).
6. **Kata-per-kata / informasi kata / transliterasi:** endpoint atau field resmi yang diizinkan (QUR-016/043/018).
7. **Search API production:** izin eksplisit untuk pencarian isi ayat (QUR-051–054).
8. **Content Sync API:** izin + ketentuan sinkron ≥7 hari (QUR-106).
9. **Font/script mushaf & data tajwid resmi** beserta lisensinya (QUR-021/022).
10. **Hak unduh audio** bila QUR-038 diinginkan.

## 6. Fitur belum aktif + alasan nyata

| Fitur | Alasan |
|---|---|
| Tafsir & pilihan tafsir | Izin/edisi tafsir belum ada; UI menampilkan "belum tersedia", tanpa teks buatan |
| Kata per kata, informasi kata, transliterasi | Endpoint/field resmi belum tersedia pada akses ini |
| Pencarian isi ayat | Search API production belum diizinkan; yang aktif hanya pengenalan rujukan dengan status jujur |
| Mode buku, sorot timestamp, audio kata | Data/endpoint belum tersedia |
| Koleksi, sinkron lintas perangkat, migrasi guest→akun | **Tingkat 1 tidak ada** (tanpa auth/DB) |
| Content Sync, mushaf/tajwid, hadis/refleksi terkait, unduh audio | Izin, data resmi, dan/atau font berlisensi belum ada |
| Kalender & pengingat | Belum ada sistem notifikasi/akun Maktabah |

## 7. Hasil lint, typecheck, test, build (keluaran nyata)

- **Lint:** tidak dijalankan — repo tidak menyediakan skrip lint.
- **Typecheck:** tidak dijalankan — proyek JavaScript tanpa `tsc`.
- **Syntax check:** `node --check` pada `src/quran/*.js`, `server/quran/provider.js`, `src/i18n.js` → lulus.
- **Unit/integration test:** `npm test` → **tests 326 · pass 326 · fail 0** (6,43 s). Termasuk 14 test baru Fase 2–5, pemutar persisten, rute juz/bookmark/pencarian/bandingkan, provider multi-terjemahan, dan bukti modul tidak menyimpan teks.
- **i18n:** 406 kunci di masing-masing `id`, `tr`, `en`, `ar`; **0 kunci hilang**.
- **Production build:** `npm run build` → sukses, `built in 5.80 s`. Chunk Qur'an `main-Bzyt3WtZ.js` **70,45 kB (21,29 kB gzip)**, CSS `quran-Cyb8XDdV.css` **20,41 kB (3,50 kB gzip)**. Shell `catalog-By_yDVfE.js` 42,31 kB (13,18 kB gzip); `index.html`/`dersler.html` hanya memuat `catalog-*`/`dersler-*` + `style-*`.
- **Code-splitting:** `dist/index.html` dan `dist/dersler.html` **tidak** mereferensikan JS/CSS Qur'an. Chunk shell memuat `import("./main-Bzyt3WtZ.js")` secara dinamis bersama `assets/quran-Cyb8XDdV.css`.
- **Tanpa konten di repo/build/SW/localStorage:** diuji; `storage.js` tidak memuat `text_uthmani`/`translations`.

## 8. Pemeriksaan desktop/mobile & checklist Bab 16.1

Diuji live dengan `vite preview` (Functions tidak disajikan lokal, sehingga `/api/quran/*` 404 — ini justru memverifikasi status jujur).

| Pemeriksaan | Hasil |
|---|---|
| Katalog `/quran`: 404 API lokal → "Katalog gagal dimuat + Coba lagi" (bukan data palsu) | ✔ |
| `/quran/search?q=yasin`: form, rujukan, status "pencarian isi belum tersedia" | ✔ |
| `/quran/bookmarks`: daftar kosong jujur; dengan 2 pin muncul tautan `compare?a=2%3A255&b=3%3A7` | ✔ |
| `/quran/juz/1`, `/quran/compare?a=…&b=…`: status jujur saat metadata/ayat tidak tersedia | ✔ |
| Pemutar persisten: tepat **1** `.quran-module-player` di luar `.quran-content` pada semua rute | ✔ (5 rute × 4 lebar) |
| Overflow horizontal 320/360/390/414 px pada 5 rute | ✔ `scrollWidth == clientWidth` di semua kombinasi |
| Tidak ada header/footer kedua; `#quran-main` di dalam shell | ✔ |
| Error konsol | Hanya 404 `/api/quran/*` yang diharapkan di preview; tidak ada error JS |
| Checklist Bab 16.1 yang dapat diuji tanpa kredensial | ✔ untuk navigasi, isolasi rute, bookmark lokal, status jujur, responsif, atribusi, larangan scraping/konten buatan. Item yang butuh data production (114 surah, terjemahan nyata, Basmalah, audio) **tertahan kredensial** |

## 9. Risiko, cache, atribusi, cara menjalankan

- **Risiko:** (1) verifikasi konten akhir tetap butuh kredensial production; (2) multi-terjemahan belum punya pemilih edisi; (3) Fase 4 hanya lokal — pengguna yang menghapus data browser kehilangan catatan/pin; (4) fitur yang bergantung izin akan tampil "belum tersedia" sampai pemilik mengaktifkannya.
- **Cache:** respons API `public, max-age=300, s-maxage=86400, stale-while-revalidate=86400` (≤ 7 hari). Token OAuth hanya di memori server. Browser menyimpan kunci stabil, preferensi, catatan, pin, riwayat, target — **tanpa teks Qur'an**. Cache halaman ayat hanya di memori (maks. 12 entri halaman per sesi).
- **Atribusi:** baris "Data Al-Qur'an disediakan oleh Quran.Foundation…" di katalog & pembaca (4 bahasa); nama penerjemah/qari mengikuti `resource_name` dari API.
- **Jalankan:** `npm install && npm run dev`; uji `npm test`; build `npm run build`; deploy Vercel dengan Functions `api/quran/*` dan rewrite `vercel.json`. Set env Quran di Vercel sebelum verifikasi nyata.

## 10. Keputusan yang dibutuhkan dari pemilik

1. **Sumber konten:** pilih **API resmi saja (disarankan)** atau serahkan dataset berlisensi tertulis. Menyalin teks/terjemahan dari situs Quran tidak dapat dijalankan karena melanggar QUR-102/104/105 dan Terms.
2. Aktifkan kredensial + scope, lalu verifikasi `QURAN_API_TRANSLATION_ID` (boleh beberapa edisi, maks. 5).
3. Putuskan apakah izin **tafsir** dan **Search API** diminta; tanpa itu tab Tafsir dan pencarian isi tetap "belum tersedia" secara jujur.
4. Putuskan apakah **Content Sync** (offline) dan **font mushaf/tajwid** akan diadakan beserta lisensinya.
5. Konfirmasi bahwa Fase 4 tetap **Tingkat 0** (lokal) sampai auth/DB Maktabah tersedia; bila tidak, koleksi/sinkron/migrasi tidak dapat dikerjakan.
6. Setujui uji manual production setelah kredensial aktif (Al-Fatihah, Al-Baqarah, At-Tawbah, 2:255, audio, bookmark, juz, pencarian rujukan, bandingkan).
