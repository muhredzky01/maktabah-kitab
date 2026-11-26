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
| `npm test` | **374 tes, 374 lulus, 0 gagal** (10,5 s) |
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

## 5. Publikasi

- Produksi: **https://maktabah-kitab.vercel.app**
- Deployment: `dpl_65ocenFcyD13Z3oCFJxJE26xM4eK`
  (`https://maktabah-kitab-gw4oh3dj1-test11-81ef.vercel.app`).
- Verifikasi produksi (Chromium headless, 390×844): katalog 121 kartu +
  hitungan 114/86/28, nav rute Quran aktif dengan 4 ikon, tombol primer
  berbayang `0 4px 0`, pembaca Al-Baqara 20 ayat dengan toolbar ikon-saja,
  tafsir total 152 halaman, **0 error/warning konsol**, tanpa overflow.
- PDF produksi: Ibn Kathir 206, Qurtubi 206, Tabari 404 (lihat bagian 6).

## 6. Keterbatasan deploy

`.vercelignore` mengecualikan `public/data/quran/v1/tafsir/tabari/pdfs/` karena
ukurannya ±850 MB. Artinya di produksi opsi **Tabari** tetap muncul tetapi PDF-nya
404. Ini keputusan ukuran deploy yang sudah ada sebelumnya; perlu R2/Blob bila
seluruh volume Tabari ingin disajikan. Ibn Kathir dan Qurtubi ikut ter-deploy.
