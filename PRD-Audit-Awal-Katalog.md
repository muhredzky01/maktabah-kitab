# Audit Awal — Standarisasi Katalog

Status: audit awal, sebelum perubahan kode. Aplikasi lokal tersedia di `http://127.0.0.1:5173/`; situs publik diperiksa pada `https://maktabah-kitab.vercel.app/`.

## Peta rute

| Area | Repo lokal | Situs publik | Catatan |
|---|---|---|---|
| Katalog Kitab | `/`, `/#katalog`; pembaca kitab terbuka sebagai dialog | `/`, `/#katalog` | Situs publik tidak menampilkan navigasi Al-Qur'an. |
| Al-Qur'an | `/quran`, `/quran/surah/:surahId`, `/quran/surah/:surahId/:ayah`, `/quran/juz/:juz`, `/quran/bookmarks`, `/quran/search`, `/quran/compare`, `/quran/tafsir` | `/quran` menghasilkan 404 | Tidak ada halaman Al-Qur'an publik yang dapat dibandingkan; jangan simpulkan parity dari homepage. |
| Dersler | `/dersler.html`; pemutar video dan koleksi/PDF dibuka dari katalog | `/dersler.html` | 368 pelajaran video, 479 PDF Mektubat Kırk Mana, dan 5 koleksi (852 item). |
| Belajar | `/mutaalaa.html`; pilihan kitab dan aktivitas belajar ditampilkan dalam halaman yang sama | `/mutaalaa.html` | Portal terpisah “Klasik Medrese Portalı”, dengan enam kitab dan mode belajar/imtihan/baca. |

Rute turunan Al-Qur'an dicatat dari implementasi lokal dan tautan katalog. Rute yang dapat dibuka publik belum lengkap: hanya tiga area di atas tersedia; `/quran` terbukti 404.

## Inventaris komponen dan penyimpanan

| Area | Implementasi utama | Fitur/penyimpanan yang terlihat |
|---|---|---|
| Shell Maktabah | `src/main.js`, `src/i18n.js`, `src/themeToggle.js` | Navigasi global, bahasa Indonesia/Türkçe/English/العربية, tema, penghitung tersimpan. |
| Katalog Kitab | `src/catalog.js`, `src/catalogRouteState.js`, `src/dataLoader.js`, `src/pdfReader.js`, `src/readingHistory.js` | Cari judul/bidang, filter taksonomi, urut judul A–Z/Z–A, kisi/daftar, paginasi, simpan buku, terakhir dibaca, pembaca dialog, TOC/PDF asli/teks tertata. |
| Al-Qur'an | `src/quran/main.js`, `catalogView.js`, `reader.js`, `bookmarksView.js`, `tafsirView.js`, `storage.js`, `src/pdfReader.js` | Cari surah/juz, tab Surah/Juz/Urutan wahyu, filter Makkiyah/Madaniyah, ayat tersimpan, posisi baca, teks Arab dan terjemahan, mushaf PDF, tafsir. |
| Dersler | `src/dersler.js`, `src/derslerFavorites.js`, `src/videoProgress.js`, `src/offlineVideoStore.js`, `src/offlinePdfStore.js` | Cari, kategori, koleksi pelajaran, favorit materi, lanjut menonton/progres video, simpan offline video/PDF, keadaan unduhan kosong. |
| Belajar | `public/mutaalaa.html` | Aplikasi mandiri; enam kitab dengan bab, soal, mode kartu/imtihan/baca dan penanda soal. Penyimpanan progres memakai key `soru_cevap_progress_quduri` dan `soru_cevap_last_session`, terpisah dari shell Maktabah. |

Saat pembaca kitab dibuka, aplikasi lokal menambahkan riwayat `maktabah-reading-history-v1`. Area-area lain memiliki state tersendiri; migrasi atau adapter bersama harus menjaga format dan arti data lama. Pembaca PDF Maktabah yang tersedia adalah `src/pdfReader.js`; sumber eksternal Dersler dan mushaf juga masih dibuka langsung.

## Matriks audit awal

| Kemampuan | Katalog Kitab | Al-Qur'an | Dersler | Belajar |
|---|---|---|---|---|
| Pencarian/filter | Ada: judul dan bidang | Ada: surah/juz serta filter tempat turun | Ada: judul/kategori | Katalog enam kitab; pencarian umum terpisah |
| Sortir | Ada: judul naik/turun | Ada: urutan surah/juz/wahyu | Urutan konten, tidak ada sortir umum terverifikasi | Urutan tetap |
| Tersimpan | Buku | Ayat | Materi pelajaran | Penanda soal, bukan item katalog bersama |
| Lanjutkan/progres | Terakhir dibaca; bukan persentase | Surah/ayat terakhir | Lanjut menonton dan progres video | Sesi/progres belajar lokal |
| Detail/pembaca | Dialog PDF/TOC/teks | Pembaca ayat, tafsir, mushaf PDF | Video, berkas PDF, koleksi | Kartu soal, imtihan, baca langsung |
| Loading/kosong/error | Data katalog dan hasil kosong | Status loading/error/kosong tersedia dalam kode; belum dipaksa saat audit | Hasil kosong dan unduhan kosong terlihat | Tidak ada state jaringan yang terlihat pada katalog statis |
| Konsistensi shell | Sesuai shell Maktabah | Sesuai shell Maktabah lokal | Sesuai shell Maktabah | Aplikasi/identitas dan state tersendiri |
| Responsif | Overflow horizontal di 390×844 | Kontrol dan deskripsi terpotong di 390×844 | Navigasi/filter terpotong di 390×844 | Kartu/konten melebar melewati viewport di 390×844 |

Kesetaraan saat ini paling rendah pada integrasi Tersimpan, sortir/progres lintas area, serta pola mobile. Tidak semua kontrol interaktif, kondisi gagal jaringan, tema/bahasa, atau performa perangkat rendah telah diuji; tabel ini adalah baseline audit, bukan klaim QA lengkap.

## Fitur khusus yang perlu dipertahankan

- Katalog Kitab: navigasi koleksi, filter bidang, layout kisi/daftar, paginasi, pembaca PDF/TOC dan tautan PDF asli.
- Al-Qur'an: teks Arab/terjemahan tidak boleh diubah, pencarian dan tab surah/juz/wahyu, ayat tersimpan, lanjut baca, dan pilihan tafsir.
- Dersler: 368 video, 479 PDF, koleksi, favorit, progres tonton, dan unduhan offline.
- Belajar: enam kitab, bab/soal, mode kartu, imtihan, baca, versi soal ringkas/berpenjelasan, dan progres/sesi lokal.

## Risiko dan pemblokir

1. **Situs publik tertinggal dari repo:** navigasi dan homepage publik tidak memuat Al-Qur'an; `/quran` mengembalikan 404. Perubahan PRD di repo tidak akan terlihat di situs publik tanpa deployment, yang PRD larang.
2. **Data tersimpan terpisah:** buku, ayat, materi video, unduhan offline, dan sesi Belajar menggunakan model/penyimpanan berbeda. Jangan mengubah penghitung tersimpan atau menghapus/menggabungkan data lama tanpa migrasi yang dijelaskan.
3. **Tafsir PDF terblokir sumber:** PRD melarang membuat PDF dari OCR. PDF asli Qurthubi jilid 11 dan Ibnu Katsir jilid 1 bagian 3 tidak ditemukan di sumber lokal yang diaudit; berkas asli diperlukan untuk menyelesaikan bagian itu.
4. **Lokalisasi/tema:** shell utama memiliki empat bahasa dan tema; Belajar adalah aplikasi mandiri berbahasa/tema tersendiri. Integrasi tidak boleh mengubah teks Qur'an, arti penghitung, pilihan bahasa, tema, atau identitas visual tanpa keputusan eksplisit.
5. **Performa:** katalog berisi 2.178 kitab, 852 item Dersler, dan data Al-Qur'an besar. Filter/progres baru perlu menghindari render semua konten dan tidak membuat persentase yang tidak didukung data.
6. **Mobile:** tangkapan 390×844 menunjukkan overflow/clipping pada semua area lokal. Uji throttling CPU 4× dan jaringan lambat belum dijalankan.

## Baseline screenshot

Screenshot viewport desktop 1280×900 dan mobile 390×844 tersimpan di folder sesi `files/prd-baseline/`:

- `public-catalog-{desktop,mobile}.png`, `public-dersler-{desktop,mobile}.png`, `public-belajar-{desktop,mobile}.png`
- `local-catalog-{desktop,mobile}.png`, `local-quran-{desktop,mobile}.png`, `local-dersler-{desktop,mobile}.png`, `local-belajar-{desktop,mobile}.png`

Screenshot Quran publik tidak dibuat karena route menghasilkan 404. Screenshot adalah baseline visual; kondisi sebelum/sesudah pada rute yang sama perlu dibandingkan pada fase implementasi.
