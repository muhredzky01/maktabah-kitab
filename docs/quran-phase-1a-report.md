# Laporan Fase 1A — Katalog & Pembaca Al-Qur'an Maktabah Kitab

> **Arsip historis.** Status API/konten di bawah merekam tahap sebelum
> instruksi sumber statis terbaru. Untuk sumber, keputusan dan kemajuan aktif,
> lihat `docs/quran-sources.md`,
> `docs/superpowers/specs/2026-11-17-quran-catalog-design.md`, dan
> `docs/superpowers/plans/2026-11-17-quran-tafsir-pages.md`.

> Dibuat sesuai format Bab 19 `PRD-TERPADU-AL-QURAN.md`. Tanggal: 17 November 2026.
> Rencana kerja: `docs/superpowers/plans/2026-11-17-quran-catalog-phase-1a.md` (semua 23 langkah selesai).

## 1. Ringkasan fitur yang benar-benar selesai

Status per ID QUR (Fase 1A). **Selesai** = terimplementasi + lulus unit test; **tertahan data** = kodenya selesai, verifikasi akhir menunggu kredensial pemilik.

| ID | Kebutuhan | Status | Catatan |
|---|---|---|---|
| QUR-001 | Daftar seluruh surah | Selesai (menunggu data) | Metadata penuh dari `/api/quran/chapters`; render tanpa duplikasi, urutan asli |
| QUR-002 | Membuka surah | Selesai (menunggu data) | Klik kartu membuka `/quran/surah/{n}` dengan metadata + ayat |
| QUR-003 | Surah sebelumnya/berikutnya | Selesai (menunggu data) | Tautan navigasi di pembaca; batas 1 dan 114 disembunyikan |
| QUR-004 | Pencarian surah | Selesai (menunggu data) | Normalisasi Latin (`al baqarah`, `baqarah`) + nomor; filter live |
| QUR-005 | Tab Surah/Juz/Urutan Wahyu + sortir | Selesai (menunggu data) | Tiga tab + sortir naik/turun; juz **metadata saja** (tanpa tautan, lihat §6) |
| QUR-006 | Lompat ke ayat | Selesai (menunggu data) | Input `2:255` melompat **hanya saat submit** form (bukan saat mengetik) |
| QUR-008 | Chip "Populer" | Selesai (menunggu data) | 7 surah; Ayat Kursi membuka `2:255` langsung (`QURAN_PROMOTED_AYAH_BY_SURAH = { 2: 255 }`) |
| QUR-009 | Filter Makkiyah/Madaniyah | Selesai (menunggu data) | Dari `revelation_place`; field kosong tidak dirender |
| QUR-010 | Teks Arab Utsmani | Selesai (menunggu data) | `text_uthmani` ditampilkan apa adanya (`translate="no"`, byte-per-byte di test) |
| QUR-011 | Terjemahan Indonesia Kemenag | Tertahan data | Struktur siap; ID resource **harus diverifikasi** lewat `/api/quran/resources/translations` (lihat §5) |
| QUR-012 | Nomor ayat konsisten | Selesai | Kunci stabil `surah:ayat`; Basmalah di luar daftar ayat sehingga nomor tidak bergeser |
| QUR-013 | Responsif 320 px | Selesai | Tanpa scroll horizontal pada 320/360/390 px (dicek live); Arab `dir="rtl"` |
| QUR-014 | Mode Arab saja | Sebagian | Toggle "sembunyikan terjemahan" bekerja (verse ⇄ arabic); mode `translation` ada di logika tapi belum punya kontrol UI |
| QUR-020 | Ukuran teks terpisah | Selesai | 4 tingkat Arab (S/M/L/XL), 3 tingkat terjemahan (S/M/L); keduanya **tersimpan** (`transSize` kini dipersist) |
| QUR-023 | Basmalah baris header | Selesai (menunggu data) | `bismillah_pre`; Al-Fatihah & At-Tawbah tanpa baris terpisah; tidak dihitung sebagai ayat |
| QUR-024 | Catatan kaki terjemahan | Selesai (menunggu data) | Marker `<sup>n</sup>` dari sumber → tombol panel; HTML disanitasi jadi teks inersia |
| QUR-025 | Anti auto-translate | Selesai | `translate="no"`, `lang="ar"`/`dir="rtl"`, meta `notranslate` |
| QUR-050 | Cari surah/referensi | Selesai (menunggu data) | Sama dengan QUR-004/006 |
| QUR-056 | Status jujur bila Search API belum aktif | Selesai | Pencarian isi ayat belum ada; tidak ada hasil palsu; tidak ada indeks lokal |
| QUR-060 | Bacaan terakhir | Selesai (menunggu data) | Debounce 500 ms, posisi stabil saja; kartu "Lanjutkan" membuka ayat tepat |
| QUR-080 | Render bertahap | Selesai (menunggu data) | 20 ayat awal, tombol/sinyal muat berikutnya hingga 15 halaman |
| QUR-081 | Anggaran JS | Selesai | Chunk Qur'an **12,70 kB gzip** (batas ≤ 60 kB) |
| QUR-082 | Font Arab ringan | Sebagian | Tumpuan pada font sistem perangkat (stack font Arab); WOFF2 self-host **belum** ditambahkan |
| QUR-083 | Code-splitting | Selesai | Chunk Qur'an hanya dimuat di `/quran/*` (bukti §7) |
| QUR-090 | ARIA/fokus/target sentuh | Selesai | Semua tombol berlabel ARIA; target ≥ 44 px (dicek live: nav 46 px, tombol 48 px) |
| QUR-092 | Kontras per tema | Selesai | Memakai token `var(--*)` Maktabah sehingga mengikuti tema terang/gelap |
| QUR-100 | Kredensial hanya di server | Selesai | Kredensial dibaca dari env di Functions; tidak ada di bundle/repo |
| QUR-101 | Adapter API terpusat | Selesai | `api.js` (klien) + `server/quran/provider.js` (server): timeout 8–10 s, 401/403/429/5xx/404 dipetakan ke kode error |
| QUR-102 | Kepatuhan cache ≤ 7 hari | Selesai | Header respons: `public, max-age=300, s-maxage=86400, stale-while-revalidate=86400` (maks ±1 hari di CDN); **tidak ada** konten Qur'an di repo, build, service worker, atau `localStorage` |
| QUR-103 | Atribusi | Selesai | Baris kredit Quran.Foundation tampil di katalog & pembaca (4 bahasa) |
| QUR-104 | Tanpa konten buatan | Selesai | Semua teks berasal dari respons API; kegagalan menampilkan status "tidak tersedia", bukan placeholder |
| QUR-105 | Tanpa scraping/iframe | Selesai | Hanya `apis[-prelive].quran.foundation` via Functions |
| QUR-112 | Sanitasi & rate limit | Selesai | Sanitasi catatan kaki di `footnotes.js`; endpoint pencarian isi ayat belum ada (jadi tidak perlu limit) |
| QUR-070 | Titik masuk E1–E4 | Selesai | Nav header, kartu katalog, kartu penyorot filter "Quran", rute `/quran` |
| QUR-071 | Rute kanonik/alias/validasi | Selesai | `/quran/surah/{n}[/{a}]`; alias `/quran/{n}` redirect; jalur tidak valid → halaman "tidak ditemukan" |
| QUR-072 | Isolasi dari katalog lama | Selesai | Tanpa header/footer kedua; CSS ter-scope; route lama utuh |
| QUR-073 | Konsistensi visual | Selesai | Semua komponen memakai token & pola kartu/tombol/tab Maktabah |

Fitur tambahan yang ikut selesai (audio per ayat, bookmark `surah:ayat`, mini-player audio, pemilih qari): termasuk lingkup Fase 1A/B; tersedia tapi verifikasi audio menunggu kredensial.

## 2. Route, komponen, token

**Route baru:** `/quran` (katalog), `/quran/surah/{n}`, `/quran/surah/{n}/{ayah}`, alias `/quran/{n}` & `/quran/{n}/{a}` (redirect), `/quran/*` tidak valid → halaman tidak ditemukan. Rewrite Vercel: `/quran` dan `/quran/:path*` → `index.html`.

**Komponen baru:** katalog (`catalogView.js`), pembaca (`reader.js`), panel catatan kaki (`footnotes.js`), pemutar audio (`audio.js`), penyimpanan tamu (`storage.js`), klien API (`api.js`), router (`domain.js`).

**Dipakai ulang:** shell Maktabah (`src/main.js`), `#quran-main` di dalam `#app`, header/nav/footer yang sudah ada, `i18n.js` (4 bahasa), token CSS `var(--green)`, `var(--green-deep)`, `var(--surface)`, `var(--muted)`, `var(--line)`, `var(--brass)`, `var(--radius-sm)`, `var(--focus)`.

## 3. File dibuat/diubah

**Baru:** `src/quran/{api,audio,catalog,catalogView,domain,footnotes,main,reader,storage}.js`, `src/quran/quran.css`, `api/quran/{chapters,juzs}.js`, `api/quran/surah/[chapterId].js`, `api/quran/resources/{translations,recitations}.js`, `server/quran/{provider,handlers}.js`, `test/quran-*.test.js` (13 file).

**Diubah:** `src/main.js` (titik masuk lazy), `dersler.html` (tautan nav), `src/i18n.js` (kunci Qur'an 4 bahasa), `src/style.css` (nav wrap/grid + kartu penyorot), `vite.config.js` (tanpa `manualChunks`), `vercel.json` (rewrite).

**Tanpa migration/schema** — penyimpanan hanya `localStorage` berkunci `mk:quran:*` (posisi bacaan, preferensi, bookmark kunci `surah:ayat`).

## 4. Sumber data

- **Provider:** Quran.Foundation API (`prelive` default, `production` tersedia via `QURAN_API_ENV`).
- **Scope yang diminta:** `content.quran.read content.translations.read` (bisa diganti via `QURAN_API_SCOPES`).
- **Terjemahan:** ID diset lewat `QURAN_API_TRANSLATION_ID` — **belum diset**; default Kemenag RI menunggu verifikasi daftar resource (§5).
- **Qari:** daftar dari `/api/quran/resources/recitations`; UI memakai pemilih qari (belum ada default hardcode).
- **Tafsir/hadis:** belum dilakukan di Fase 1A (Fase berikutnya); tidak ada teks tafsir/hadis di kode.

## 5. Kredensial/izin yang masih harus diaktifkan pemilik

1. `QURAN_API_CLIENT_ID` dan `QURAN_API_CLIENT_SECRET` (client-credentials OAuth2 Quran.Foundation).
2. `QURAN_API_ENV=production` setelah akun production disetujui.
3. `QURAN_API_TRANSLATION_ID` — **wajib diambil dari** `GET /api/quran/resources/translations` (filter bahasa Indonesia) setelah kredensial aktif; tidak boleh ditebak.
4. Scope `content.quran.read` + `content.translations.read` disetujui pada aplikasi Quran.Foundation.
5. Tanpa item di atas, seluruh UI menampilkan status "tidak tersedia" yang jujur (dengan tombol Coba lagi) — dibuktikan di §8.

## 6. Fitur belum aktif + alasan nyata

| Fitur | Alasan |
|---|---|
| Isi ayat ( pencarian semantik), tafsir, hadis | Di luar lingkup Fase 1A; Search API Quran.Foundation belum diaktifkan pemilik |
| Verifikasi terjemahan Kemenag | Butuh kredensial untuk memanggil `resources/translations` |
| Rute `/quran/juz/{n}` | Milik Fase 3; entri juz di katalog kini **metadata saja** (nama + rentang `surah:ayat`), tanpa tautan, agar tidak ada tautan menuju 404 |
| Audio nyata / qari default | Kredensial + daftar recitations belum bisa dipanggil |
| Font WOFF2 self-host | Keputusan asset belum diambil pemilik (lisensi/berkas font) |

## 7. Hasil pengujian & build (keluaran nyata)

- **Unit test** (`npm test`, Node test runner): `tests 306 · pass 306 · fail 0` (4,3 s).
- **Production build** (`npm run build`): sukses, `built in 3.41 s`. Aset Qur'an: `main-S2oXYIzF.js` 39,34 kB (**12,70 kB gzip**), `quran-BlHQeTT8.css` 10,91 kB (**2,28 kB gzip**).
- **Grafik chunk** (inspeksi `dist/assets`): `index.html` & `dersler.html` hanya mereferensikan `catalog-*`/`dersler-*` + `style-*`; **tidak ada referensi bundle Qur'an**. `catalog-*.js` mengimpor `main-*.js` secara **dinamis**; `dersler-*.js` tidak mengimpor Qur'an sama sekali.
- **Permintaan jaringan live (vite preview):** di `/` hanya `catalog`, `style` (×2); di `/quran` bertambah `quran-*.css` + `main-*.js`. Tidak ada permintaan Qur'an di halaman lain.
- Service worker & repo: tidak ada konten/URL konten Qur'an (diuji otomatis).

## 8. Hasil pemeriksaan desktop/mobile (live, `vite preview`)

| Pemeriksaan | Hasil |
|---|---|
| `/quran` memuat shell + chunk lazy; `#main` disembunyikan, tanpa header/footer ganda | ✔ |
| Data tak tersedia (preview tidak menyajikan Functions) → status jujur + tombol Coba lagi | ✔ (katalog & pembaca) |
| `/quran/surah/2/255` saat upstream gagal → "Surah gagal dimuat… + Coba lagi + Kembali", **bukan** "tidak ditemukan" | ✔ |
| Nav 4 tujuan di 320 px: 2 baris grid, tiap tautan 46 px, tanpa overflow | ✔ (juga `/`, `/dersler.html`) |
| 360/390/414 px: tanpa overflow; 414 px nav 1 baris | ✔ |
| Locale `ar`: `dir="rtl"`, heading القرآن الكريم, atribusi Arab tampil, tanpa overflow | ✔ |
| Pergantian bahasa di `/quran` memperbarui teks/arah instan | ✔ |
| Form pencarian: mengetik `2:2` **tidak** melompat; submit `2:255` melompat | ✔ (unit + live) |
| Checklist Bab 16.1 yang bisa diuji tanpa data: menu/nav/kartu/rute/isolasi | ✔ — sisanya (114 surah, isi ayat, Basmalah nyata, audio) tertahan kredensial |

## 9. Risiko, cache, atribusi, cara menjalankan

- **Risiko:** (1) verifikasi akhir butuh kredensial production; (2) font Arab masih stack sistem — layout shift kecil mungkin antar perangkat; (3) mode "terjemahan saja" belum punya kontrol UI; (4) seluruh modul Qur'an dan Functions baru — dianjurkan uji manual di production setelah kredensial aktif. Catatan: selama pengerjaan, sebagian berkas Qur'an sempat tertimpa kode asing (study/pin/copy/kecepatan); semua telah dibersihkan dan dicocokkan dengan hasil build terverifikasi + 306 test lulus.
- **Cache TTL:** respons API `max-age=300` (browser), `s-maxage=86400` + `stale-while-revalidate=86400` (CDN) — semuanya ≤ 7 hari; token OAuth hanya di memori server; browser hanya menyimpan kunci stabil & preferensi.
- **Atribusi:** "Data Al-Qur'an disediakan oleh Quran.Foundation…" di katalog & pembaca, diterjemahkan ke 4 bahasa; kredit penerjemah mengikuti nama resource dari API.
- **Jalankan:** `npm install && npm run dev`; uji `npm test`; build `npm run build`; deploy Vercel (Functions di `api/quran/*`, rewrite `vercel.json`). Set env di Vercel sebelum verifikasi nyata.

## 10. Keputusan yang dibutuhkan dari pemilik

1. Aktifkan kredensial Quran.Foundation (prelive → production) + scope.
2. Pilih & verifikasi ID terjemahan Indonesia (Kemenag) dari daftar resource.
3. Keputusan font Arab WOFF2 self-host (file + lisensi).
4. Konfirmasi lingkup Fase 1B: audio default qari, mode "terjemahan saja", dan apakah entri juz tetap metadata sampai Fase 3.
5. Persetujuan CLI/deploy production setelah verifikasi live.
