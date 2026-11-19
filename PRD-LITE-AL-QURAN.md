# PRD LITE — Katalog Al-Qur'an untuk Maktabah Kitab
### Versi ringan: tanpa audio, backend, atau API pihak ketiga

| Item | Isi |
|---|---|
| **Versi** | 4.0-lite · 17 November 2026 |
| **Turunan dari** | `PRD-TERPADU-AL-QURAN.md` v3.0 (semua ID `QUR-xxx` dilacak di Bab 5) |
| **Proyek induk** | Maktabah Kitab — https://maktabah-kitab.vercel.app/ |
| **Perubahan arah** | Audio dan qari dihapus. Sumber Al-Qur'an, terjemahan, dan tafsir mengikuti keputusan terbaru pemilik di bawah. |
| **Penanda** | **[AUDIT]** = pastikan dari repo/katalog · **[VERIFIKASI]** = pastikan lisensi/fakta saat implementasi · **[PUTUSAN]** = keputusan penyederhanaan |

---

# 0. APA YANG BERUBAH DARI PRD TERPADU

> **Keputusan pemilik terbaru (18 November 2026), menggantikan batasan konten terkait:** gunakan `quran-uthmani.txt` mulai Al-Fatihah, `id.indonesian.txt` untuk terjemahan per ayat, dan tafsir per halaman. Qurthubi dan Ibnu Katsir disajikan sebagai teks; Ath-Thabari dibaca dari PDF asli tanpa OCR. Pembaca tetap menyediakan ketiga sumber dengan Ibnu Katsir sebagai pilihan awal. PDF Ath-Thabari hanya untuk preview lokal, dikecualikan dari Git dan Vercel; jangan deploy dari pekerjaan ini. Sebelum deploy berikutnya, sediakan host PDF yang disetujui.

| Aspek | PRD Terpadu v3.0 | **PRD Lite v4.0** | Alasan |
|---|---|---|---|
| Sumber teks Arab | API Quran Foundation | **File `quran-uthmani.txt` yang disediakan pemilik** (Bab 3.1) | Mulai dari Al-Fatihah; sumber dipertahankan persis |
| Sumber terjemahan | API Quran Foundation | **`id.indonesian.txt` dari Kementerian Agama RI via Tanzil.net** (Bab 3.2) | Per ayat; atribusi dan status izin dicatat |
| Backend / serverless / OAuth / Developer Console | Wajib | **Dihapus** | Situs statis cukup |
| Cache ≤ 7 hari, Content Sync, pre-live/production | Wajib (aturan Terms QF) | **Tidak berlaku** — Terms QF hanya mengikat konten yang diambil dari QF | Data dibundel statis dari sumber sendiri; aturan lisensi sumber yang berlaku |
| Audio, qari, pemutar, sorot ayat aktif, kecepatan, ulang | QUR-030–039, 091 | **Dihapus** | Permintaan pemilik |
| Search API | Fase 3, butuh izin | **Pencarian lokal** di klien (QUR-051) | Data ada di perangkat |
| Tafsir | Dari API | **Tiga sumber per halaman; Ath-Thabari via PDF tanpa OCR, dua sumber lain berupa teks; Ibnu Katsir sebagai default** | PDF Ath-Thabari hanya untuk preview lokal |
| Offline | Content Sync, Fase 5 | **Service worker sederhana** (opsional, L4) | Data statis → mudah |
| Akun | Tingkat 0/1 | Tetap dua tingkat, **Tingkat 1 hanya bila Maktabah punya auth** | Tidak membangun apa pun yang baru |
| Alat uji | lint, typecheck, integrasi, E2E | `node --test` + checklist manual | Lebih ringan |
| Fase | 0, 1A, 1B, 2, 3, 4, 5 | **L0–L4** dengan tugas kecil | Cocok untuk Copilot Free / laptop baru |

**Yang dipertahankan utuh:** halaman beranda (Surah/Juz/Urutan Wahyu, sortir, populer), pembaca (Arab + terjemahan, basmalah, catatan kaki, lompat ayat, prev/next), mode tampil, pengaturan, bacaan terakhir, bookmark + Saved, Study Mode, pencarian, catatan/koleksi/pin, integrasi navigasi, aksesibilitas, performa, dan seluruh aturan integritas teks.

---

# 1. RINGKASAN PRODUK

Katalog **Al-Qur'an** (القرآن الكريم) sebagai bagian native Maktabah Kitab: pengguna membaca teks Arab dan terjemahan Indonesia per ayat, mencari dan menandai ayat, serta menelusuri tiga tafsir per halaman — di dalam satu situs, memakai design system Maktabah.

**Prinsip:** native bukan tempelan · akurasi di atas dekorasi · tidak ada konten buatan yang tampak resmi · guest-friendly · progressive enhancement · non-destructive terhadap katalog lama · **sesedikit mungkin alat dan dependensi**.

**Di luar cakupan:** audio/qari; backend dan API pihak ketiga; OCR teks Al-Qur'an; pemetaan otomatis ayat-ke-halaman tafsir; QuranReflect, komunitas, learning plans, radio, donasi, newsletter; login baru; iframe/scraping; deploy dari sesi ini.

---

# 2. KEPUTUSAN PENYEDERHANAAN

| # | Topik | Keputusan [PUTUSAN] |
|---|---|---|
| S1 | Arsitektur | Hanya **file statis**: HTML/JS/CSS + JSON per surah. Tidak ada server route, database, atau variabel rahasia |
| S2 | Framework | **Ikuti stack Maktabah yang ada [AUDIT]**. Bila modul harus berdiri sendiri: HTML + ES modules + CSS tanpa framework (atau Vite vanilla). Dilarang menambah library UI/animasi/state |
| S3 | Dependensi baru | Tidak ada dependensi runtime baru. Alat build OCR/PDF hanya dependensi development dan memakai model lokal |
| S4 | Data | Dibangun oleh `scripts/build-quran-data.mjs`, lalu disajikan dari `/public/data/quran/v1/` sebagai JSON same-origin |
| S5 | Pencarian | Indeks teks ternormalisasi dimuat malas (lazy) hanya di halaman pencarian; pencocokan substring di klien |
| S6 | State pengguna | `localStorage` (`mk:quran:*`); adapter ke "Saved" bila ada |
| S7 | Uji | `node --test` untuk logika murni + checklist manual di HP |
| S8 | Hosting | Tetap Vercel statis; tidak ada fungsi serverless |
| S9 | Audio | **Tidak ada.** Tidak ada elemen `<audio>`, tombol putar, pemilih qari, atau pengaturan terkait |
| S10 | Dataset tambahan | Tafsir tiga sumber adalah persyaratan produk; kata-per-kata, transliterasi, dan multi-terjemahan tetap opsional |

---

# 3. SUMBER KONTEN

> Sumber lokal dan status validasinya dicatat di `docs/quran-sources.md`; hasil pilot OCR dicatat di `docs/quran-ocr-pilot.md`. Status izin publikasi adalah konfirmasi pemilik, bukan verifikasi dokumen independen.

## 3.1 Teks Arab

- Sumber utama: file pemilik `scripts/quran/sources/quran-uthmani.txt`, berformat `surah|ayah|teks`.
- Konten dimulai tepat pada Al-Fatihah 1:1; tidak ada pengantar atau materi sebelum surah tersebut.
- Validasi wajib menemukan 114 surah berurutan dan 6.236 ayat, dari 1:1 sampai 114:6.
- Teks Arab, harakat, dan tanda baca dipertahankan persis. Normalisasi hanya boleh dilakukan pada indeks pencarian terpisah; tidak ada OCR, koreksi, atau teks buatan.

## 3.2 Terjemahan Indonesia

- Sumber: file pemilik `scripts/quran/sources/id.indonesian.txt`; 6.236 catatan ayat cocok dengan kunci sumber Arab.
- Header sumber menyebut Kementerian Agama RI sebagai penerjemah dan Tanzil.net sebagai penyedia.
- Tampilkan per ayat dan pertahankan teks apa adanya, termasuk catatan sumber bila ada.
- Pemilik mengonfirmasi izin publikasi/distribusi untuk situs ini. Dokumen izin belum dilampirkan atau diperiksa secara independen; pertahankan atribusi dan nyatakan statusnya sebagai konfirmasi pemilik, bukan verifikasi lisensi.

## 3.3 Validasi integritas data (wajib pada setiap build)

Skrip build gagal (exit code ≠ 0) bila salah satu pemeriksaan ini tidak lolos:

| Pemeriksaan | Aturan |
|---|---|
| Jumlah surah | Tepat 114, nomor 1–114 berurutan |
| Total ayat | Tepat **6.236** (penomoran Hafs) |
| Jangkar jumlah ayat | 1:7 · 2:286 · 36:83 · 67:30 · 112:4 · 114:6 |
| Konsistensi terjemahan | Jumlah ayat terjemahan per surah = jumlah ayat Arab; tidak ada ayat kosong |
| Tanpa penggeseran | Ayat dengan nomor `n` memuat penanda angka Arab sesuai `n` (bila sumber punya penanda) |
| Kerusakan karakter | Tidak ada karakter pengganti `�`; tidak ada karakter kontrol; set tanda baca/harakat Arab tidak berkurang dibanding sumber (hitung per surah dan simpan di `manifest.json`) |
| Juz | 30 juz; juz 1 mulai 1:1, juz 2 mulai 2:142, juz 3 mulai 2:253, juz 30 mulai 78:1 |
| Basmalah | `bismillah_pre=false` untuk Al-Fatihah (1) dan At-Tawbah (9); `true` untuk surah lain |
| Hash | `manifest.json` memuat hash tiap file; berubahnya data di luar skrip = terdeteksi |

Jumlah ayat per surah lainnya dibandingkan dengan **dua sumber independen** (mis. katalog Maktabah vs dataset terjemahan); ketidakcocokan = hentikan dan periksa manual.

## 3.4 Validasi tafsir dan data

- Validasi sumber Arab dan terjemahan seperti Bab 3.3; metadata surah/juz berasal dari `quran-data.xml` resmi Tanzil, versi 1.0, lisensi dinyatakan `cc-by` tanpa menebak versi lisensinya.
- Tafsir disajikan per halaman PDF, terpisah dari pembaca ayat. Tidak membuat atau menyimpan pemetaan ayat-ke-halaman.
- Inventory wajib meliputi seluruh halaman PDF: 18.327 halaman Al-Qurthubi, 24.884 Ath-Thabari, dan 4.865 Ibnu Katsir. Ath-Thabari ditampilkan melalui PDF asli; teks Qurthubi dan Ibnu Katsir dimuat dari data halaman.
- Ekstrak lapisan teks PDF yang layak. OCR lokal `ind+ara` digunakan untuk halaman Ibnu Katsir dan halaman Al-Qurthubi yang teksnya hilang atau tidak layak, setelah pilot representatif dinyatakan terbaca. Jangan OCR Ath-Thabari.
- Labeli OCR sebagai teks mesin dan tampilkan peringatan untuk confidence di bawah 50%. Confidence tidak menjamin akurasi; jangan menyebut teks telah dikoreksi atau ditinjau manusia.
- PDF Ath-Thabari disalin hanya ke aset preview lokal; kecualikan direktori PDF dari Git dan Vercel. Sebelum deploy, pindahkan PDF ke storage/host yang disetujui dan atur URL same-origin/terpercaya. Sumber tafsir ditampilkan sebagai Al-Qurthubi, Ath-Thabari, atau Ibnu Katsir, dengan jilid/bagian/nomor halaman PDF.

## 3.5 Metadata surah dan juz

Sumber metadata: file resmi Tanzil `quran-data.xml` (versi 1.0, lisensi dinyatakan `cc-by`). Validasi 114 surah, 6.236 ayat, dan 30 titik awal juz. Jangan menebak versi CC BY atau mengarang arti nama surah bahasa Indonesia bila tidak tersedia.

## 3.6 Atribusi dan lisensi

Cantumkan atribusi Tanzil untuk teks Arab Utsmani dan metadata; cantumkan Kementerian Agama RI via Tanzil.net untuk terjemahan. Atribusi tafsir menyertakan nama sumber, jilid, bagian, serta halaman PDF. Izin publikasi tafsir/terjemahan adalah konfirmasi pemilik yang belum diverifikasi secara independen. Tidak ada iklan di tengah teks Al-Qur'an atau tafsir.

---

# 4. ALAT DAN STRUKTUR (VERSI RINGAN)

## 4.1 Perbandingan alat

| Kebutuhan | v3.0 | **Lite** |
|---|---|---|
| Ambil data | Server route + OAuth + API QF | Build lokal dari teks sumber dan PDF tafsir |
| OCR tafsir | — | PDF.js dan Tesseract lokal; OCR hanya saat build |
| Simpan data | Cache TTL di edge/server | JSON statis same-origin di `public/data/quran/v1/` |
| Rahasia | `QURAN_API_CLIENT_SECRET` dst. | Tidak ada |
| Pencarian isi | Search API | Indeks lazy Arab/Indonesia + substring di klien |
| Audio | `<audio>` + API audio | Tidak ada |
| Offline | Content Sync | Service worker cache statis (opsional) |
| Uji | lint + typecheck + integrasi + E2E | `node --test` + checklist manual |
| Dependensi runtime | bergantung stack | **0 baru** |

## 4.2 Struktur folder (sesuaikan konvensi repo [AUDIT])

```
scripts/
  build-quran-data.mjs        ← validasi sumber → ekstrak/OCR lokal → tulis JSON
  quran/sources/              ← teks dan metadata input; tidak disajikan publik
public/data/quran/v1/
  manifest.json               ← versi, hash, hitungan, atribusi
  chapters.json, juzs.json    ← metadata Tanzil tervalidasi
  surah/1.json … 114.json     ← { id, verses:[{ n, ar, tr, fn }] }
  search/ar.json, search/id.json ← indeks pencarian (dimuat malas)
  tafsir/{source}/            ← katalog dan teks per bagian PDF
src/quran/                    ← halaman, pembaca, pencarian, bookmark, dan klien dataset
test/quran-*.test.js          ← node --test
```

## 4.3 Aturan teknis

- Satu berkas JSON per surah; jangan memuat seluruh Al-Qur'an untuk membuka satu surah.
- `Cache-Control` panjang boleh dipakai karena data statis bersumber sendiri; nama file memuat versi (`/data/quran/v1/…`) agar pembaruan tidak tertahan cache.
- Kompresi gzip/brotli (bawaan Vercel). Ukuran data: **ukur saat build dan catat di `manifest.json`**; tidak ada angka perkiraan yang saya jamin.
- Tidak ada `eval`, tidak ada `innerHTML` dengan data dari file tanpa sanitasi.

---

# 5. PERSYARATAN FUNGSIONAL (SEMUA ID DILACAK)

**Status:** **Tetap** = sama dengan v3.0 · **Diubah** = tujuan sama, cara berbeda · **Hapus** = dihapus atas permintaan pemilik (audio) · **N/A** = tidak relevan setelah API dihapus · **Tunda** = tetap di backlog, bergantung dataset/izin · **Baru** = ditambahkan.
**Fase Lite:** L1 data · L2 MVP baca · L3 studi & pencarian · L4 personalisasi/offline/polesan.

| Status | Jumlah ID |
|---|---:|
| Tetap | 41 |
| Diubah | 17 |
| Tunda | 13 |
| N/A | 1 |
| Hapus (audio) | 11 |
| Baru | 7 |
| **Total ID v3.0 dilacak** | **83** |

| ID | P | Fase v3.0 | Kebutuhan | Status Lite | Fase Lite | Catatan Lite |
|---|---|---|---|---|---|---|
| QUR-001 | P0 | 1A | Daftar seluruh surah | **Tetap** | L2 |  |
| QUR-002 | P0 | 1A | Membuka surah | **Tetap** | L2 |  |
| QUR-003 | P0 | 1A | Surah sebelumnya/berikutnya | **Tetap** | L2 |  |
| QUR-004 | P0 | 1A | Pencarian surah | **Tetap** | L2 |  |
| QUR-005 | P0 | 1A | Tab Surah/Juz/Urutan Wahyu + sortir | **Tetap** | L2 | Juz & Urutan Wahyu dari metadata tervalidasi (3.4), bukan dari API |
| QUR-006 | P0 | 1A | Lompat ke ayat | **Tetap** | L2 |  |
| QUR-007 | P1 | 3 | Info surah | **Diubah** | L3 | Info surah dari metadata saja (tempat turun, urutan, jumlah ayat) |
| QUR-008 | P1 | 1A | Chip "Populer" | **Tetap** | L2 |  |
| QUR-009 | P1 | 1A | Filter Makkiyah/Madaniyah, jumlah ayat | **Tetap** | L2 |  |
| QUR-010 | P0 | 1A | Teks Arab Utsmani berharakat | **Diubah** | L1–L2 | Dari `quran-uthmani.txt`; mulai di 1:1, validasi 3.3 |
| QUR-011 | P0 | 1A | Terjemahan Indonesia (Kemenag RI default) | **Diubah** | L1–L2 | Terjemahan dari file berlisensi/disiapkan pemilik (3.2); edisi & lisensi tampil |
| QUR-012 | P0 | 1A | Penanda & nomor ayat konsisten | **Tetap** | L2 |  |
| QUR-013 | P0 | 1A | Responsif | **Tetap** | L2 |  |
| QUR-014 | P0 | 1A | Mode Arab saja | **Tetap** | L2 |  |
| QUR-015 | P1 | 2 | Mode terjemahan saja | **Tetap** | L3 |  |
| QUR-016 | P1 | 3 | Kata per kata | **Tunda** | L3 | Butuh dataset berlisensi; menu tersembunyi bila tidak ada |
| QUR-017 | P1 | 2 | Beberapa terjemahan | **Tunda** | L3 | Butuh >1 dataset terjemahan berlisensi; slot tersedia (7.1) |
| QUR-018 | P1 | 3 | Transliterasi | **Tunda** | L3 | Butuh dataset berlisensi; menu tersembunyi bila tidak ada |
| QUR-019 | P1 | 3 | Mode terjemahan seperti buku | **Tetap** | L3 |  |
| QUR-020 | P0 | 1A | Ukuran teks Arab dan terjemahan terpisah | **Tetap** | L2 |  |
| QUR-021 | P1 | 5 | Pilihan script/font mushaf | **Tunda** | L4+ | Tanpa sumber script/tajwid; tetap backlog |
| QUR-022 | P2 | 5 | Mushaf Tajwid | **Tunda** | L4+ | Tanpa sumber script/tajwid; tetap backlog |
| QUR-023 | P0 | 1A | Basmalah | **Tetap** | L2 |  |
| QUR-024 | P0 | 1A | Catatan kaki terjemahan | **Diubah** | L2 | Aktif hanya bila sumber terjemahan punya catatan kaki; jika tidak, fitur tersembunyi |
| QUR-025 | P0 | 1A | Perlindungan auto-translate | **Tetap** | L2 |  |
| QUR-030 | P0 | 1B | Pemutar audio per ayat dan per surah | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-031 | P0 | 1B | Qari | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-032 | P1 | 3 | Sorot ayat berbasis timestamp (audio per surah) | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-033 | P1 | 2 | Auto-scroll mengikuti ayat aktif | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-034 | P1 | 2 | Ulang ayat/rentang/surah | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-035 | P1 | 2 | Kecepatan audio | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-036 | P1 | 3 | Audio kata per kata | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-037 | P1 | 2 | Pemutar persisten (mini-player) | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-038 | P2 | 5 | Unduh audio | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-039 | P0 | 1B | Putar berurutan ayat→ayat + sorot ayat aktif | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-040 | P1 | 3 | Tafsir per ayat | **Diubah** | L3 | Tiga sumber ditampilkan native per halaman, tidak dipetakan ke ayat |
| QUR-041 | P1 | 3 | Pilih tafsir | **Diubah** | L3 | Al-Qurthubi, Ath-Thabari, Ibnu Katsir; Ibnu Katsir default |
| QUR-042 | P1 | 3 | Study Mode | **Tetap** | L3 | Tab tampil sesuai data yang ada |
| QUR-043 | P1 | 3 | Informasi kata | **Tunda** | L3 | Butuh dataset berlisensi; menu tersembunyi bila tidak ada |
| QUR-044 | P2 | 5 | Ayat terkait | **Tunda** | L4+ | Butuh sumber berlabel; tidak dihasilkan sendiri |
| QUR-045 | P2 | 5 | Hadis terkait | **Tunda** | L4+ | Butuh sumber berlabel; tidak dihasilkan sendiri |
| QUR-046 | P2 | 5 | Pelajaran/refleksi terstruktur | **Tunda** | L4+ | Butuh sumber berlabel; tidak dihasilkan sendiri |
| QUR-050 | P0 | 1A | Cari surah/referensi | **Tetap** | L2 |  |
| QUR-051 | P1 | 3 | Cari kata/frasa dalam ayat | **Diubah** | L3 | Pencarian lokal, indeks lazy (bukan Search API) |
| QUR-052 | P1 | 3 | Hasil pencarian | **Diubah** | L3 | Pencarian lokal, indeks lazy (bukan Search API) |
| QUR-053 | P1 | 3 | Filter Arab / terjemahan | **Diubah** | L3 | Pencarian lokal, indeks lazy (bukan Search API) |
| QUR-054 | P1 | 3 | Buka hasil | **Diubah** | L3 | Pencarian lokal, indeks lazy (bukan Search API) |
| QUR-055 | P2 | 5 | Riwayat pencarian | **Tetap** | L4 |  |
| QUR-056 | P0 | 1A | Status pencarian lokal | **Diubah** | L3 | Status jujur bila indeks lokal belum tersedia |
| QUR-060 | P0 | 1A | Bacaan terakhir | **Tetap** | L2 |  |
| QUR-061 | P0 | 1B | Bookmark ayat | **Tetap** | L2 |  |
| QUR-062 | P1 | 4 | Catatan pribadi | **Tetap** | L4 | Lokal; akun bila ada auth |
| QUR-063 | P1 | 4 | Pin ayat | **Tetap** | L4 | Lokal; akun bila ada auth |
| QUR-064 | P1 | 4 | Bandingkan ayat | **Tetap** | L4 | Lokal; akun bila ada auth |
| QUR-065 | P1 | 4 | Koleksi bookmark | **Tetap** | L4 | Lokal; akun bila ada auth |
| QUR-066 | P2 | 5 | Beberapa penanda bacaan bernama | **Tunda** | L4+ |  |
| QUR-067 | P2 | 5 | Riwayat/kalender | **Tunda** | L4+ |  |
| QUR-068 | P2 | 5 | Target membaca | **Tunda** | L4+ |  |
| QUR-069 | P2 | 5 | Pengingat | **Tunda** | L4+ |  |
| QUR-070 | P0 | 1A | Titik masuk E1–E4 (Bab 5.1) | **Tetap** | L2 |  |
| QUR-071 | P0 | 1A | Rute kanonik, alias, validasi | **Tetap** | L2 |  |
| QUR-072 | P0 | 1A | Isolasi dari katalog lama | **Tetap** | L2 |  |
| QUR-073 | P0 | 1A | Konsistensi visual | **Tetap** | L2 |  |
| QUR-074 | P1 | 1B | Integrasi sistem **Saved** | **Tetap** | L2 | Adapter Saved bila ada [AUDIT] |
| QUR-075 | P1 | 4 | Migrasi guest → akun | **Tetap** | L4 | Hanya bila ada auth |
| QUR-080 | P0 | 1A | Render bertahap | **Tetap** | L2 |  |
| QUR-081 | P0 | 1A | Anggaran JS & waktu muat | **Tetap** | L2 |  |
| QUR-082 | P0 | 1A | Satu font Arab ringan | **Tetap** | L2 |  |
| QUR-083 | P0 | 1A | Code-splitting | **Tetap** | L2 |  |
| QUR-084 | P1 | 2 | Hormati `prefers-reduced-motion` & `saveData`; prefetch surah berikut | **Diubah** | L3 | Tanpa prefetch audio/API; reduced-motion dipertahankan |
| QUR-090 | P0 | 1A | Label ARIA, fokus terlihat, target sentuh ≥ 44 px | **Tetap** | L2 |  |
| QUR-091 | P0 | 1B | Audio aksesibel | **Hapus** | — | Dihapus atas permintaan pemilik (audio/qari) |
| QUR-092 | P0 | 1A | Kontras per tema | **Tetap** | L2 |  |
| QUR-100 | P0 | 1A | Kredensial hanya di server | **N/A** | — | Tidak ada secret/API di versi Lite; larangan secret di klien tetap berlaku |
| QUR-101 | P0 | 1A | Adapter API terpusat | **Diubah** | L2 | Pemuat data statis terpusat + error handling |
| QUR-102 | P0 | 1A | Kepatuhan cache | **Diubah** | L1 | Kepatuhan lisensi sumber (bukan cache QF) |
| QUR-103 | P0 | 1A | Atribusi | **Diubah** | L2 | Atribusi Tanzil, Kementerian Agama RI via Tanzil, dan sumber tafsir |
| QUR-104 | P0 | 1A | Tanpa konten buatan | **Diubah** | L1–L2 | Tidak ada teks agama yang ditulis/diperbaiki AI; OCR diberi label mesin |
| QUR-105 | P0 | 1A | Tanpa scraping & tanpa iframe | **Tetap** | L1 | Tanpa scraping/iframe Quran.com |
| QUR-106 | P1 | 5 | Offline via Content Sync saja | **Diubah** | L4 | Service worker cache statis (opsional) |
| QUR-110 | P1 | 4 | Kepemilikan data pengguna | **Tetap** | L4 |  |
| QUR-111 | P1 | 4 | Privasi | **Tetap** | L4 |  |
| QUR-112 | P0 | 1A | Sanitasi & rate limit | **Diubah** | L2 | Sanitasi catatan kaki; tanpa rate limit server |
| QUR-120 | P0 | — | Pemuat teks Arab Utsmani | **Baru** | L1 | Build dari `quran-uthmani.txt`, mulai 1:1, validasi 6.236 ayat |
| QUR-121 | P0 | — | Validasi integritas data pada build | **Baru** | L1 | Semua pemeriksaan Bab 3.3 lulus; gagal = build berhenti |
| QUR-122 | P0 | — | Terjemahan Indonesia per ayat | **Baru** | L1 | `id.indonesian.txt`; Kementerian Agama RI via Tanzil.net; izin owner-confirmed |
| QUR-123 | P1 | — | Tautan ke pembaca tafsir per halaman | **Baru** | L3 | Tautan menuju pembaca tafsir mandiri |
| QUR-124 | P1 | — | Pencarian isi ayat lokal | **Baru** | L3 | Arab (tanpa harakat) & terjemahan; indeks dimuat malas |
| QUR-125 | P2 | — | Offline sederhana | **Baru** | L4 | Service worker meng-cache berkas statis; ada cara memperbarui versi data |
| QUR-126 | P0 | — | Tafsir native per halaman | **Baru** | L1–L3 | Data statis tiga sumber, metadata OCR, dan navigasi mandiri |

---

# 6. SPESIFIKASI LAYAR (RINGKAS; DETAIL LENGKAP ADA DI PRD TERPADU BAB 6)

## 6.1 Beranda `/quran`
Header katalog ("Al-Qur'an" + "القرآن الكريم") → kartu **Lanjutkan Membaca** → pencarian nama surah/nomor/rujukan → tab **Surah · Juz · Urutan Wahyu** + sortir → chip **Populer** (Ayat Kursi 2:255, Yasin, Al-Mulk, Ar-Rahman, Al-Waqi'ah, Al-Kahfi, Al-Muzzammil) → filter Makkiyah/Madaniyah → daftar 114 surah (nomor · Arab · Latin · arti · jumlah ayat · badge tempat turun · "Baca"). Pencarian teks Arab dan Indonesia tersedia di halaman pencarian tersendiri. Field yang tidak ada di metadata disembunyikan.

## 6.2 Pembaca `/quran/surah/{n}` dan `/quran/surah/{n}/{ayah}`
Kartu header surah → baris Basmalah (bila `bismillah_pre`) → daftar ayat: penanda `n:ayat` · Arab (`lang="ar" dir="rtl"`, rata kanan, `line-height` ≥ 2) · terjemahan (LTR) + superskrip catatan kaki (sheet) · aksi: bookmark, salin, bagikan, pelajari → navigasi: lompat ke ayat, surah sebelumnya/berikutnya. Render bertahap ±20 ayat. Deep link menyorot dan menggulir ke ayat target (sorotan hilang setelah beberapa detik / saat pengguna berinteraksi). Seluruh kontainer Qur'an `translate="no"`, meta `notranslate`.

**Tidak ada** tombol putar, pemilih qari, mini-player, auto-scroll audio, atau pengaturan audio di layar mana pun.

## 6.3 Mode tampilan dan pengaturan
Mode: ayat-per-ayat (default) · Arab saja · terjemahan saja · terjemahan seperti buku (L3). Pengaturan: ukuran Arab (4 tingkat), ukuran terjemahan (3), tampil/sembunyi terjemahan & nomor ayat, mode, tema (ikut Maktabah). Opsional bila dataset ada: pilihan/penambahan terjemahan, transliterasi, kata-per-kata. Disimpan di `mk:quran:settings`.

## 6.4 Study Mode (L3)
Panel memuat tab **Ayat** (Arab + terjemahan), **Tafsir** (tautan ke pembaca tafsir mandiri), dan **Catatan** (L4). Teks tafsir tidak ditempelkan pada ayat dan tidak berubah saat ayat yang dipilih berubah. Kata-per-kata tetap opsional bila dataset tersedia.

## 6.5 Pembaca tafsir `/quran/tafsir`
Pembaca terpisah menyediakan pemilih sumber, jilid, bagian PDF, dan nomor halaman. Ibnu Katsir dipilih secara default. Qurthubi dan Ibnu Katsir menampilkan teks halaman dan provenance; Ath-Thabari membuka PDF asli di PDF.js tanpa memuat teks OCR. Peringatkan untuk confidence OCR di bawah 50%; halaman kosong atau tanpa teks terbaca ditandai jelas. Navigasi tidak membuat asosiasi ayat-ke-halaman.

## 6.6 Bookmark `/quran/bookmarks`
Daftar kunci `surah:ayat` (cuplikan terjemahan diambil dari berkas surah saat tampil), hapus, buka. Terintegrasi dengan "Saved" bila ada. L4 menambah koleksi, catatan, pin, bandingkan.

---

# 7. DATA DAN PENYIMPANAN

## 7.1 Skema berkas

```jsonc
// chapters.json (ringkas)
{ "id": 1, "name_arabic": "…", "name_latin": "…", "name_english": "…",
  "verses_count": 7, "revelation_place": "makkah|madinah",
  "revelation_order": 5, "bismillah_pre": false }

// juzs.json (ringkas)
{ "juz_number": 1, "start": { "surah": 1, "ayah": 1 },
  "verse_mapping": { "1": "1-7", "2": "1-141" } }

// surah/1.json (ringkas; tafsir tidak dipetakan ke ayat)
{ "id": 1, "verses": [{ "n": 1, "ar": "…", "tr": "…", "fn": [] }] }

// surah/{n}.json
{ "id": 1, "verses": [ { "n": 1, "ar": "…teks persis dari sumber…", "tr": "…terjemahan…", "fn": [] } ] }

// manifest.json
{ "version": 1, "builtAt": "…", "counts": { "surahs": 114, "ayahs": 6236 },
  "tafsir": { "pages": { "total": 48076, "bySource": {…}, "byMethod": {…}, "byQuality": {…} } },
  "sources": { "arabic": {…}, "translation": {…}, "metadata": {…}, "tafsir": [ … ] },
  "files": { "surah/1.json": { "sha256": "…", "bytes": 0 } } }
```
Tafsir teks berada di `tafsir/{source}/v{volume}/part{part}.json`, berisi `{ sourceId, volume, part, sourceFile, sourceSha256, pages: [{ pdfPage, text, method: "pdf-text" | "ocr" | "unavailable", confidence?, quality }] }`. Katalog Ath-Thabari berisi `pdfFile` dan `pageCount`; PDF-nya ada di `tafsir/tabari/pdfs/` hanya untuk preview lokal dan tidak ikut Git/Vercel. Tidak ada field ayat. Sumber terjemahan dipertahankan per ayat; teks Quran dan tafsir tidak disimpan di `localStorage`.

## 7.2 Penyimpanan pengguna

| Key | Isi |
|---|---|
| `mk:quran:lastRead` | `{ surah, ayah, ts }` |
| `mk:quran:bookmarks` | `[{ key:"2:255", ts }]` |
| `mk:quran:settings` | `{ arabSize, transSize, showTranslation, showNumbers, mode, … }` |
| `mk:quran:notes` (L4, lokal) | `[{ key, body, ts }]` |

Semua akses dibungkus `try/catch`; aplikasi tetap jalan bila storage tidak tersedia. **Tingkat 1** (sinkron akun/"Saved") hanya bila audit menemukan auth/DB; migrasi guest→akun dengan konfirmasi; skema baru additive & reversible; setiap catatan dibatasi per pemilik.

---

# 8. PERFORMA, AKSESIBILITAS, KEAMANAN

**Performa (Android low-spec):** modul dimuat malas; ±20 ayat awal lalu bertahap; satu font Arab ringan (WOFF2, `font-display: swap`, jaga harakat/waqf, lisensi terbuka **[VERIFIKASI]**; dilarang font per-halaman v1/v2); daftar 114 surah dengan CSS sederhana; transisi hanya `transform/opacity`, hormati `prefers-reduced-motion`; indeks pencarian dimuat hanya di halaman pencarian. Target: JS tambahan ≤ ±60 KB gzip, surah pertama < 1,5 dtk di 4G lambat, Lighthouse mobile tidak turun, Al-Baqarah mulus — **diukur, bukan diasumsikan**.

**Aksesibilitas:** label ARIA, fokus terlihat, target sentuh ≥ 44 px, navigasi keyboard untuk sheet/panel, kontras sesuai token pada tiap tema, `lang`/`dir` per komponen, status tidak hanya lewat warna.

**SEO/i18n:** judul dinamis per surah; canonical konsisten; karena data statis, halaman surah boleh dirender statis. UI mengikuti i18n Maktabah **[AUDIT]**; teks Qur'an & terjemahan `translate="no"`.

**Keamanan/privasi:** tidak ada secret/kredensial di mana pun; sanitasi isi catatan kaki (teks atau whitelist tag minimal); catatan pribadi tidak masuk analytics/log; pengguna dapat menghapus bookmark/catatan; perbarui kebijakan privasi bila ada data pribadi di akun.

**State:** skeleton saat memuat; "Surah/ayat tidak ditemukan"; error per fitur dengan "Coba lagi" bila berkas JSON gagal dimuat; halaman tafsir yang hilang/kosong ditandai jelas; teks OCR di bawah ambang confidence diberi peringatan.

---

# 9. ROADMAP LITE — TUGAS KECIL

Satu tugas ≈ satu permintaan ke AI coding agent; commit per tugas.

| Fase | Tugas | Hasil |
|---|---|---|
| **L0 Audit** | Sumber dan keputusan produk ditetapkan pemilik; provenance dicatat di `docs/quran-sources.md` | Keputusan konten tersedia |
| **L1 Data** | Parse teks Arab/terjemahan/metadata · inventaris PDF tafsir · pilot OCR lokal · bangun Quran, indeks, katalog, dan halaman tafsir statis dengan manifest | 6.236 ayat dan 48.076 halaman tafsir tervalidasi |
| **L2 MVP baca** | L2-01 entri navigasi + kartu katalog + kartu penyorot filter "Quran" · L2-02 beranda: daftar, tab, sortir, populer, search surah/referensi · L2-03 pembaca: Arab + terjemahan, basmalah, render bertahap · L2-04 catatan kaki (sheet), lompat ayat, prev/next, rute alias & tidak-ditemukan · L2-05 pengaturan + `mk:quran:*` + bacaan terakhir · L2-06 bookmark + adapter Saved + `/quran/bookmarks` · L2-07 atribusi + a11y dasar + font | Seluruh P0 lulus |
| **L3 Studi & pencarian** | Mode terjemahan saja/buku · halaman juz · pencarian lokal lazy · Study Mode dengan tautan ke pembaca tafsir independen per halaman · navigasi tiga sumber tafsir · salin/bagikan ayat · info surah | Fitur studi dan pencarian |
| **L4 Personalisasi & polesan** | L4-01 catatan, koleksi, pin, bandingkan (lokal/akun) · L4-02 migrasi guest→akun (bila ada auth) · L4-03 service worker cache statis (opsional) · L4-04 riwayat pencarian lokal · L4-05 polesan performa/a11y/SEO | Fitur P1/P2 |

**Gerbang:** data Quran dan seluruh inventory halaman tafsir harus lolos validasi sebelum rilis publik; periksa atribusi, status izin, dan checklist 10.1.

---

# 10. PENERIMAAN DAN PENGUJIAN

## 10.1 Checklist (MVP = L0–L2)

- [ ] Navigasi "Al-Qur'an", kartu katalog, dan kartu di filter "Quran" membuka `/quran`; hasil filter lama tidak berubah
- [ ] 114 surah tampil (nomor, Latin, Arab, arti, jumlah ayat, tempat turun); tab Surah/Juz/Urutan Wahyu dan sortir bekerja
- [ ] Pencarian menemukan "baqarah", "al-fatihah", "36", dan `2:255`
- [ ] Al-Fatihah: 7 ayat, tanpa baris Basmalah terpisah; At-Tawbah: tanpa Basmalah; Al-Baqarah: Basmalah sebagai baris header, 286 ayat, scroll mulus
- [ ] Teks Arab persis seperti sumber katalog; terjemahan cocok nomor ayat; catatan kaki (bila sumber punya) bekerja
- [ ] Teks Arab dimulai tepat pada Al-Fatihah 1:1; tidak ada pengantar sebelum surah
- [ ] Terjemahan Indonesia tampil per ayat dari sumber yang ditentukan
- [ ] Pembaca tafsir menampilkan Al-Qurthubi, Ath-Thabari, dan Ibnu Katsir per halaman; Ibnu Katsir menjadi default
- [ ] Pembaca tafsir berdiri terpisah dari ayat; tidak ada pemetaan ayat-ke-halaman
- [ ] Qurthubi dan Ibnu Katsir memiliki teks atau status kosong/tidak tersedia; OCR diberi label dan confidence rendah diberi peringatan
- [ ] Ath-Thabari dapat dibaca per halaman dari PDF asli tanpa OCR; aset PDF hanya untuk preview lokal dan tidak masuk Git/Vercel
- [ ] Arab RTL rapi, harakat tidak terpotong, tanpa overflow horizontal
- [ ] Ukuran font, tampil/sembunyi terjemahan, mode tampil tersimpan; bacaan terakhir dan bookmark bertahan setelah reload; `localStorage` diblokir tidak merusak halaman
- [ ] **Tidak ada elemen audio/qari di mana pun**
- [ ] Atribusi Tanzil untuk teks Arab dan metadata; Kementerian Agama RI via Tanzil.net untuk terjemahan; sumber tafsir, jilid/bagian/halaman; status izin tetap disebut sebagai konfirmasi pemilik
- [ ] `node scripts/build-quran-data.mjs` dan `node --test` lulus; total ayat 6.236
- [ ] Route, login, Dersler, PDF reader, dan katalog lama tidak berubah
- [ ] Diuji di HP Android low-spec

## 10.2 Uji otomatis (`node --test`)
Parsing `surah:ayat`; validasi nomor/ batas ayat; normalisasi pencarian (Latin & Arab); logika Basmalah; validator data (kasus rusak: ayat hilang, ayat dobel, karakter `�`, jumlah tak cocok); pemformat referensi; store `localStorage` dengan storage tidak tersedia.

## 10.3 Uji kritis manual

| Kasus | Harapan |
|---|---|
| `/quran/surah/115` | Halaman "tidak ditemukan" |
| `2:255` dari search bar | Membuka Al-Baqarah, menyorot ayat 255 |
| `/quran/tafsir` | Ibnu Katsir jilid 1/bagian 1/halaman 1 dipilih secara default |
| Ganti sumber atau halaman tafsir | URL/state tafsir berubah mandiri dari ayat |
| Halaman tafsir gagal dimuat | Error jelas + tombol "Coba lagi" |
| Halaman OCR di bawah ambang | Teks diberi label OCR dan peringatan confidence |

---

# 11. PROMPT UNTUK AI CODING AGENT

## 11.1 Prompt induk (simpan sebagai instruksi proyek)
```text
Tugas: tambah katalog Al-Qur'an (Arab + terjemahan Indonesia, TANPA audio) ke Maktabah Kitab. Spesifikasi: PRD-LITE-AL-QURAN.md.
Batas: modul native; tanpa backend/API pihak ketiga/secret, tanpa design system kedua, tanpa mengganti stack, tanpa dependensi runtime baru, tanpa fitur audio/qari. OCR tafsir lokal build-time saja.
Konten: teks Arab dari quran-uthmani.txt mulai tepat di Al-Fatihah; terjemahan per ayat dari id.indonesian.txt; tafsir Al-Qurthubi, Ath-Thabari, dan Ibnu Katsir per halaman, dengan Ibnu Katsir default. JANGAN menulis, memperbaiki, menerjemahkan, atau memparafrasekan ayat/terjemahan/tafsir. Jangan normalisasi/menghapus harakat pada teks tampilan. Tafsir tidak dipetakan ke ayat. Validasi data (Bab 3.3–3.4) wajib hijau sebelum UI memakai data.
Integrasi: pakai ulang komponen/token Maktabah; CSS ter-scope; tidak ubah route/login/pencarian global lama.
Kerja: satu tugas per permintaan; tulis test untuk logika murni; jalankan perintah dan laporkan hasil NYATA; bila ragu atau data tidak ada, tampilkan status jujur — jangan tombol palsu atau placeholder seperti data asli.
```
## 11.2 Prompt per fase
- **L0:** "Validasi file sumber yang disediakan pemilik, hitung dan hash teks, metadata Tanzil, serta inventaris PDF; jangan mengganti sumber atau menebak izin."
- **L1:** "Bangun data statis Quran dan tafsir per halaman dari sumber yang ditentukan; jalankan OCR tafsir lokal hanya setelah pilot; validasi semua sumber dan manifest."
- **L2:** "Implementasikan Bab 6.1–6.3 dan 6.6 membaca `public/data/quran/`: beranda, pembaca (Basmalah, catatan kaki, render bertahap), pengaturan, bacaan terakhir, bookmark + adapter Saved bila ada. Tanpa audio."
- **L3:** "Tambahkan mode terjemahan saja/buku, halaman juz, pencarian lokal lazy, Study Mode dengan tautan ke pembaca tafsir independen per halaman, salin/bagikan. Default tafsir Ibnu Katsir."
- **L4:** "Tambahkan catatan, koleksi, pin, bandingkan, migrasi guest→akun (bila ada auth), service worker cache statis, riwayat pencarian lokal, polesan."

## 11.3 Laporan akhir tiap fase
ID selesai/sebagian/belum; file dibuat/diubah; komponen dipakai ulang; sumber data (edisi, lisensi); hasil build & test **dengan keluaran nyata**; hasil checklist 10.1; hal yang butuh keputusan pemilik.

---

# 12. CHECKLIST PEMILIK, RISIKO, KEPUTUSAN TERBUKA

| # | Tugas pemilik |
|---|---|
| 1 | Kerja di branch/backup; pastikan baseline situs berjalan |
| 2 | Sediakan `quran-uthmani.txt`, `id.indonesian.txt`, `quran-data.xml`, dan tiga set PDF tafsir |
| 3 | Pemilik mengonfirmasi izin publikasi/distribusi terjemahan dan tafsir; dokumen pendukung belum ditinjau independen |
| 4 | Tinjau sampel OCR dan teks halaman tafsir sebelum publikasi |
| 5 | Putuskan font Arab (lisensi terbuka, cakupan harakat) |
| 6 | Putuskan apakah Maktabah punya akun/"Saved" (menentukan Tingkat 1) |
| 7 | Siapkan HP Android low-spec untuk uji |
| 8 | Perbarui kebijakan privasi/atribusi |

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kesalahan parser teks sumber | Teks ayat salah/bergeser | Cocokkan seluruh 6.236 kunci dan hash sumber |
| OCR tafsir keliru | Isi halaman dapat salah | OCR lokal; pilot sampel; label metode/confidence; jangan klaim koreksi manusia |
| Izin publikasi belum diverifikasi independen | Risiko hukum/etika | Simpan atribusi, nyatakan hanya konfirmasi pemilik, tinjau dokumen sebelum rilis publik |
| Dataset statis besar | Lambat/penyimpanan bertambah | Load malas per ayat/sumber/bagian, ukur output manifest/build |

**Keputusan pemilik yang sudah ditetapkan:** file Arab dan terjemahan, tafsir per halaman dari tiga sumber, Ibnu Katsir sebagai default, OCR tafsir lokal setelah pilot, serta tanpa deploy dari sesi ini. Informasi bibliografi/edisi PDF yang tidak dapat dibuktikan dari berkas sumber tidak boleh dikarang.

# LAMPIRAN — REFERENSI

- Provenance, hash, status izin, inventory, dan catatan OCR: `docs/quran-sources.md` dan `docs/quran-ocr-pilot.md`
- Sumber metadata Tanzil: <https://tanzil.net/res/text/metadata/quran-data.xml>
