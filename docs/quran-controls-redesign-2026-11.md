# Laporan Redesain Kontrol Modul Al-Qur'an (November 2026)

> Lanjutan dari pekerjaan copilot. Fokus: menyamakan seluruh kontrol `/quran`,
> pembaca, dan tafsir dengan sistem tombol "chunky/3D" ala Duolingo **tanpa**
> mengubah identitas visual, fitur, rute, atau data.
> Sumber teks/terjemahan/tafsir tetap 100% data lokal pemilik di
> `public/data/quran/v1` (114 surah, 6.236 ayat, katalog tafsir + PDF).

## 1. Yang berubah

### a. Sistem tombol & token

Lapisan baru di akhir `src/quran/quran.css` ("Modern controls (2026-11)"):

- Token scoped ke `.quran-main`: `--q-strong`, `--q-strong-text`,
  `--q-strong-shadow`, `--q-strong-hover`, `--q-panel`, `--q-panel-soft`,
  `--q-edge`, `--q-ring`, `--q-icon-size`; override gelap di
  `html[data-theme="dark"] .quran-main`.
- Kelas `.quran-btn` dengan varian `-primary`, `-secondary`, `-ghost`,
  `-lite`, `-sm`; radius 12–14 px, bayangan `0 4px 0`, tekan `translateY(2px)`
  + bayangan `0 1px 0`, hanya `transform`/`opacity` yang dianimasikan.
- Semua ikon adalah SVG inline (aria-hidden), ukuran 17–20 px.
- Aturan baru memakai selektor ganda (`.quran-btn.quran-btn`) agar menang dari
  lapisan CSS lama; tidak ada `!important` baru.

### b. Navigasi

- Di rute Quran saja (`html.quran-route`, dipasang dari `isQuranPath`), nav
  berubah menjadi tab bar bersegmen dengan pil aktif. Halaman katalog kitab,
  Dersler, dan Mutaalaa tetap memakai nav lama.
- Ikon nav ada di markup dengan atribut `hidden`, hanya ditampilkan oleh CSS
  rute Quran; href "Katalog kitab" yang diubah copilot menjadi
  `/index.html#katalog` dipertahankan.
- ≤720 px nav menjadi grid 2×2.

### c. Katalog `/quran`

- Tombol hero: "Baca per halaman", "Ayat tersimpan", "Baca tafsir" menjadi
  `quran-btn` dengan ikon.
- Bilah pencarian dengan ikon dan tombol bersihkan.
- Filter Surah/Juz/Urutan-wahyu menjadi segmented control; chip tempat
  (Semua/Makkiyah/Madaniyah) menampilkan jumlah 114/86/28; kontrol urut
  "Naik/Turun" tetap ada sebagai satu tombol dengan ikon.
- Kartu: tombol buka/simpan versi chunky; FAB "kembali ke atas" muncul setelah
  scroll >360 px.
- Navigasi keyboard panah pada grup segmented (fokus + pilih).

### d. Pembaca `/quran/surah/:id/:ayat`

- Toolbar dikelompokkan: tautan kembali bergaya ghost (transparan), aksi di
  kanan (mushaf, bookmark, tafsir, pengaturan); label disembunyikan ≤560 px
  (ikon saja) dengan `aria-label` tetap.
- Panel pengaturan: mode bacaan menjadi segmented dengan glyph, ukuran teks
  memakai stepper `A− / nilai / A+` (bukan tiga tombol besar), terjemahan
  memakai switch `role="switch"` + `aria-checked`.
- ≤720 px panel menjadi bottom sheet (`position: fixed; bottom: 0; max-height:
  72vh`) dengan pegangan dan tombol tutup.
- Semantik lama dipertahankan: mode `arabic` mematikan terjemahan; menyalakan
  terjemahan mengembalikan mode ke `verse`.

### e. Tafsir `/quran/tafsir`

- Select kitab/jilid/bagian diberi chevron, tinggi 48 px, dan dinonaktifkan bila
  hanya ada satu opsi.
- Baris provenans "Sumber: …" menjadi badge.
- Tombol kembali dan "Buka berkas PDF" menjadi chunky ghost/secondary + ikon.
- Pager PDF bawaan (input halaman, `/ total`, zoom −/+) di-restyle **hanya**
  untuk `.quran-tafsir-pdf-reader`; pembaca PDF di katalog kitab tidak tersentuh.
- Total halaman menampilkan placeholder `–` sebelum PDF selesai dimuat.
- Pager non-PDF (input, −/+, progress, "Halaman X dari Y", panah kiri/kanan)
  tetap ada untuk data part tanpa `pdfFile`, meski data yang dikirim saat ini
  semuanya PDF.

## 2. Yang sengaja tidak diubah

- Palet, font, radius, bayangan, dan gaya kartu lama; hanya tint/shade dari
  warna yang sudah ada (hijau tua, hijau muda, emas, biru-teal).
- Rute dan fitur: mushaf per halaman, bookmark, catatan, pin, target, riwayat,
  pencarian rujukan, audio, auto-scroll, DSB.
- Konten: tidak ada teks Qur'an/terjemahan/tafsir baru; tidak ada scraping.
- Komponen bersama (`src/style.css`, katalog kitab, Dersler, Mutaalaa) tidak
  diubah. Restyle PDF hanya di dalam `.quran-main .quran-tafsir-pdf-reader`.
- Tidak ada library baru, blur/backdrop-filter, animasi tak berujung, atau
  animasi properti layout.

## 3. File

**Diubah**

- `src/quran/quran.css` — lapisan kontrol modern, responsif, reduced motion,
  toolbar PDF tafsir.
- `src/quran/catalogView.js` — ikon, pencarian, segmented, chip jumlah, FAB,
  navigasi keyboard.
- `src/quran/reader.js` — toolbar, ringkasan pengaturan, mode segmented,
  stepper ukuran, switch terjemahan.
- `src/quran/tafsirView.js` — select, badge provenans, tombol, pager non-PDF.
- `src/main.js` — ikon nav (hidden) + kelas `quran-route`.
- `src/i18n.js` — `quran.settings.decrease` / `quran.settings.increase`
  (id/tr/en/ar).
- `public/maktabah-assets/button-effects.js` — perbaikan observer yang membuat
  halaman membeku.
- `test/button-effects.test.js` (baru) — regresi pembekuan.
- `test/quran-entry-points.test.js`, `test/mutaalaa-navigation.test.js` —
  regex nav mengizinkan SVG opsional.
- `test/quran-catalog-view.test.js` — label tombol mushaf dibaca dari
  `.quran-btn-label`.

**Baru**

- `docs/quran-controls-redesign-2026-11.md` (laporan ini).
- `docs/verification/*.png` (bukti visual).

**Tidak ikut dikirim**

- `public/__mobile-preview.html` dibuat hanya untuk mengukur lebar 360/390/768/
  1280 px dan sudah dihapus.

## 4. Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **374 tes, 374 lulus, 0 gagal** (10,5 s) — saat redesain awal; audit mobile 28 Nov menjalankan ulang **375/375 lulus** |
| `npm run build` | Sukses (32,8 s); CSS Quran **61,00 kB** (9,58 kB gzip), chunk `main-*.js` **90,29 kB** (26,83 kB gzip), `pdfReader-*.js` 458,27 kB, worker PDF 1,27 MB |
| Error/warning konsol | **0** di katalog, pembaca, dan tafsir |
| Overflow horizontal 360/390/768/1280 px | Tidak ada (`scrollWidth == innerWidth`) |
| Mobile 390×844 + **throttle CPU 6×** | Katalog 19,9 ms/frame rata-rata (p95 79,5 ms) saat scroll 12.210 px; pembaca 17,7 ms (p95 18,8 ms); tafsir 26,9 ms (p95 128 ms, termasuk raster PDF). Tidak ada error |
| `prefers-reduced-motion: reduce` | Transisi nav/FAB ≈ 0 s; tidak ada animasi tak berujung pada kontrol baru |
| Kontras mode gelap | Primer 8,34:1; sekunder 7,38:1; chip aktif 8,34:1; chip idle 8,13:1; tab nav aktif 8,34:1; mode/switch 8,34:1 (semua ≥ WCAG AA) |
| FAB | Tersembunyi di y=0, tampil setelah scroll 700–900 px, sembunyi lagi di atas |
| Keyboard segmented | ArrowRight memindahkan fokus dan memilih opsi berikutnya (Surah → Juz) |
| PDF tafsir | Total `152`, status "Halaman 1 dari 152", kanvas ter-render (~930 KB); toolbar 44 px bulat, input 44 px, pill total |
| Layout | Katalog 3 kolom ≥768 px; select tafsir 3 kolom >860 px, 2 kolom ≤860, 1 kolom ≤720; nav 2×2 ≤720; label toolbar pembaca ikon-saja ≤560 |

### Bukti visual

| Sesudah | Sebelum |
|---|---|
| `docs/verification/quran-catalog-desktop.png` | `docs/verification/before-quran-catalog.png` |
| `docs/verification/quran-catalog-mobile-360.png` | — |
| `docs/verification/quran-reader-desktop.png` | `docs/verification/before-quran-reader.png` |
| `docs/verification/quran-reader-mobile-390.png` (bottom sheet) | — |
| `docs/verification/quran-tafsir-desktop.png` | — |
| `docs/verification/quran-tafsir-mobile-390.png` | — |
| `docs/verification/quran-tafsir-mobile-390-pdf.png` | — |

Catatan jujur:

- Tangkapan "sebelum" berasal dari arsip Playwright 24 November 2026; tidak ada
  VCS sehingga keadaan sebelum redesain tidak dapat direproduksi ulang.
- Jendela browser verifikasi 785 px, jadi tangkapan desktop adalah 785×582;
  lebar 768/1280 diverifikasi lewat matriks layout (tidak difoto).
- Tangkapan PDF diambil dari viewport; `fullPage` membongkar kanvas PDF yang
  di-virtualisasi, sehingga halaman PDF tampak kosong pada mode itu.
- Throttle CPU dilakukan lewat CDP (`Emulation.setCPUThrottlingRate` 6×) pada
  Chromium headless + emulasi perangkat 390×844.

## 4b. Audit tombol & geser mushaf mobile (28 November 2026)

Permintaan lanjutan: "perbaiki semua tampilan tombol di katalog Al-Qur'an di
versi mobile karena ada beberapa yang terpotong" dan "baca per halaman
Al-Qur'an digeser ke kiri, bukan ke kanan, dengan semulus mungkin".

Semua perubahan di bawah dibatasi `@media (max-width: 720px)` atau memakai
teknik fluid yang netral di desktop. Tidak ada rute, fitur, teks, data, atau
palet yang dihapus.

### Perbaikan

1. **Sistem tombol** — `.quran-btn` memakai variabel `--btn-gap`,
   `--btn-pad-y`, `--btn-pad-x`, `--btn-font` dengan nilai default identik
   dengan desktop, sehingga aturan mobile cukup mengganti variabel.
   `.quran-btn-text` mendapat `min-width:0`, `overflow:hidden`,
   `text-overflow:ellipsis`, `white-space:nowrap` agar label panjang
   terpotong rapi, bukan terpotong paksa.
2. **Katalog** — grid kartu ≤720 px memakai
   `repeat(auto-fill, minmax(min(100%, 168px), 1fr))`: 1 kolom di 320/360,
   2 kolom di 375+, 3 kolom di 600/720. Tab Surah/Juz/Urutan-wahyu menjadi
   grid `repeat(auto-fit, minmax(88px, 1fr))` (2 kolom di 320, 3 di 360+).
   Chip tempat dan tombol urut naik ke 44 px; input pencarian diberi
   `aria-label` dan tombol cari diberi `aria-label`/`title`.
3. **Mushaf per halaman** — pager ≤720 px menjadi grid
   `minmax(0,1fr) auto minmax(0,1fr)` dengan label; ≤480 px menjadi
   `44px minmax(0,1fr) 44px` dan label disembunyikan secara visual
   (`--btn-font:0`) sementara `aria-label` + `title` tetap ada. Animasi
   halaman berikutnya sekarang masuk dari kanan (`+36px → 0`) sehingga
   lembar bergerak **ke kiri**; halaman sebelumnya dicerminkan dari kiri.
   Pemetaan swipe/panah tidak berubah (swipe kiri = sebelumnya, swipe kanan
   = berikutnya, ArrowLeft = sebelumnya, ArrowRight = berikutnya) agar
   sesuai PRD dan tes. Zona hotspot dan input halaman mendapat `title`/
   `aria-label`.
4. **Pembaca** — tautan toolbar, tombol halaman, dan input lompat ayat
   mendapat `aria-label`/`title`. Navigasi halaman ≤720 px menjadi target
   44×54 px dengan label visual disembunyikan, tetap dapat ditemukan lewat
   nama aksesibel. Chip rujukan ayat minimal 44 px. Input lompat ayat 16 px
   agar iOS tidak melakukan zoom saat fokus.
5. **Tafsir** — kontrol halaman non-PDF (`.quran-tafsir-previous/next`)
   tidak lagi `display:none` di mobile; sekarang selebar penuh dan tetap
   terlihat. Input halaman PDF sudah 16 px; input halaman non-PDF ikut
   dinaikkan ke 16 px.
6. **Panel bawah** — panel pengaturan, Study Mode, dan catatan memakai
   `dvh` (dengan `vh` lama sebagai fallback alami), padding aman
   `env(safe-area-inset-bottom)`, dan `overscroll-behavior: contain`.
7. **Header rute Quran** — tombol tema/suara 44×44, tombol tersimpan 44 px,
   select bahasa 44 px/12 px; di ≤349 px select mengisi lebar tersedia.
8. **Kartu masuk** — breakpoint `.quran-entry-card` dipindah dari 640 px ke
   720 px agar konsisten dengan batas audit mobile.

### Matriks audit (Chromium headless, locale `id`)

| Lebar | Overflow X | Kontrol terpotong | Pager mushaf | Grid katalog | Tab katalog |
|---|---|---|---|---|---|
| 320 | tidak | tidak | 44×44 ikon | 1 kolom | 2 kolom |
| 360 | tidak | tidak | 44×44 ikon | 1 kolom | 3 kolom |
| 375 | tidak | tidak | 44×44 ikon | 2 kolom | 3 kolom |
| 390 | tidak | tidak | 44×44 ikon | 2 kolom | 3 kolom |
| 414 | tidak | tidak | 44×44 ikon | 2 kolom | 3 kolom |
| 480 | tidak | tidak | 44×44 ikon | 2 kolom | 3 kolom |
| 481 | tidak | tidak | 170×44 label | 2 kolom | 3 kolom |
| 600 | tidak | tidak | 230×44 label | 3 kolom | 3 kolom |
| 720 | tidak | tidak | 290×44 label | 3 kolom | 3 kolom |
| 768 | tidak | tidak | 180×44 (desktop) | 3 kolom | desktop |
| 1024 | tidak | tidak | 180×44 (desktop) | desktop | desktop |
| 1440 | tidak | tidak | 180×44 (desktop) | desktop | desktop |

Animasi "halaman berikutnya" pada 390 px (sampel `transform.m41`):
`17,13 → 4,35 → 0,88 → 0,09 → 0` — bergerak dari kanan ke kiri lalu diam.

### Verifikasi tambahan

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **375 tes, 375 lulus, 0 gagal** (9,2 s) |
| `npm run build` | Sukses; `quran-*.css` **73,23 kB** (11,78 kB gzip), `main-*.js` 94,42 kB, `pdfReader-*.js` 458,27 kB |
| Overflow 320–720 px | Tidak ada di katalog, mushaf, pembaca, tafsir, panel pengaturan |
| Target sentuh | Semua kontrol Quran ≥44×44 di ≤720 px; input angka 16 px |
| Mode gelap | `html[data-theme="dark"]` pada 320/390: katalog, mushaf, pembaca tanpa overflow dan tetap terbaca |
| RTL | `dir="rtl"` + locale `ar` pada 320/390/720: katalog dan pembaca tanpa overflow, ikon tercermin benar |
| Keyboard | Enter membuka panel pengaturan; Escape menutup saat fokus di dalam panel; tombol tutup bekerja via Enter |
| Zoom teks 200% | Katalog 390 px tetap tanpa overflow horizontal |
| Desktop | Aturan mobile tidak aktif di 768/1024/1440; pager tetap 180×44 dan font 15 px |

### Bukti visual

- `docs/verification/audit-2026-11-28/header-catalog-320.png`
- `docs/verification/audit-2026-11-28/toolbar-320.png`
- `docs/verification/audit-2026-11-28/mushaf-320.png`
- `docs/verification/audit-2026-11-28/dark-{catalog-320,catalog-390,mushaf-390,reader-390}.png`
- `docs/verification/audit-2026-11-28/rtl-{catalog-390,reader-390}.png`
- `docs/verification/audit-2026-11-28/zoom200-catalog-390.png`
- `docs/verification/audit-2026-11-28/prod-{catalog-320,catalog-390,catalog-list-390,mushaf-320,mushaf-390}.png`
- Data audit mentah: `verify-final.out.json`, `verify-mobile.json`,
  `verify-mobile.txt`, `verify-prod.out.json` di folder yang sama.

### Yang sengaja tidak diubah di desktop

- Chip tempat 38 px, tombol urut 42 px, chip rujukan ayat 35–43 px, dan
  stepper ukuran 44×40 px pada ≥768 px dibiarkan karena aturan "desktop
  tidak berubah satu piksel".
- Select bahasa desktop 154 px yang sebelumnya sudah mepet (teks 108 px,
  ruang 107 px) tidak diubah; perbaikan hanya di ≤720 px.
- Flag "settings toggle terpotong" pada audit otomatis adalah positif palsu
  dari elemen efek `.button-splash` (92–277 px) yang disuntikkan ke dalam
  tombol, bukan label teks yang terpotong.

## 5. Publikasi

- Produksi: **https://maktabah-kitab.vercel.app**
- Deployment audit mobile: `dpl_724QL9ebPvG1pF21c6ctGwAiysYF`
  (`https://maktabah-kitab-bku5le7ut-test11-81ef.vercel.app`), status
  `READY`, alias produksi aktif.
- Deployment redesain sebelumnya: `dpl_65ocenFcyD13Z3oCFJxJE26xM4eK`.
- Verifikasi produksi (Chromium headless, 28 November 2026):
  - 320/390/720/1024 px: katalog 121 kartu, tanpa overflow horizontal di
    katalog, mushaf, pembaca, dan tafsir.
  - Pager mushaf produksi: 44×44 ikon pada 320/390; 289,7×44 berlabel pada
    720; 180×44/font 15 px pada 1024 (desktop tidak berubah). Input halaman
    16 px di mobile, 12 px di desktop.
  - Animasi halaman berikutnya di produksi: `25,42 → 7,01 → 0,88 → 0,09 → 0`
    (bergerak ke kiri).
  - Pembaca: tombol halaman 44×53,9 px dan input lompat 16 px di mobile;
    desktop tetap 44 px/14 px.
  - Tafsir PDF: toolbar 292/362/692/956 px, input 66–76×44 px font 16 px;
    total halaman terbaca **152**.
  - **0 error/warning konsol** di seluruh halaman yang diperiksa.
- PDF produksi: Ibn Kathir part 1 **HTTP 200, 3,93 MB**; Qurtubi
  **HTTP 200, 25,56 MB**; Tabari 404 (lihat bagian 6).

## 6. Keterbatasan deploy

`.vercelignore` mengecualikan `public/data/quran/v1/tafsir/tabari/pdfs/` karena
ukurannya ±850 MB. Artinya di produksi opsi **Tabari** tetap muncul tetapi PDF-nya
404. Ini keputusan ukuran deploy yang sudah ada sebelumnya; perlu R2/Blob bila
seluruh volume Tabari ingin disajikan. Ibn Kathir dan Qurtubi ikut ter-deploy.
