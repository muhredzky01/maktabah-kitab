# Maktabah Kitab

Indonesian-language catalog for browsing and previewing books from the supplied Google Drive collections.

## Run locally

```sh
npm install
npm run dev
```

Run `npm run sync:catalog` to refresh the book catalog from public Drive folders. Run `npm test` for tests and `npm run build` for the production bundle.

The latest successful sync indexed 1,910 unique books from 334 public Drive folders. Curation retains 1,870 Drive entries; of the 170 titles previously flagged for review, 131 are assigned to approved subjects and 39 are excluded. Review decisions use titles, source folders, and selectable PDF text where available—not full visual review of every PDF. Text extraction found usable text in 63 files, found no extractable text in 102, and failed on 5; scanned and failed files therefore remain unverified by content. The separate `KUMPULAN KITAP` folder contributes 308 more PDFs, for 2,178 catalog entries total. Prohibited categories and curated titles are excluded by `src/catalogExclusions.js`; source files remain untouched in Drive. The sync follows continuation pages for large folders and skips promotional/access-instruction entries and the film collection. Drive language labels use only explicit source-folder names: 63 Drive books are identifiable as Arabic and 1,847 remain unverified; no Indonesian- or English-language folder labels were found. The catalog, reader, and Dersler interface support Indonesian, Turkish, English, and Arabic; Arabic uses right-to-left layout, while kitab titles and source category names keep their original spelling. See [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md) for catalog scope and visual system.

The reader preserves each original PDF and displays an in-app table of contents only when verified outline metadata exists. A reflowed text edition is shown only when processing/display permission is explicit and every page has human-review status. The current catalog has no such verified outline or text-edition data, so books remain available as original PDFs until that information is supplied. Automated extraction or OCR alone does not count as correction or review.

The separate [Dersler page](dersler.html) includes eight Emsile lessons, 140 source lessons across Kafiyah, Awamil, Maksud, and Bina, and 219 KITAP lessons across Alaka, Amali, İsagoci, Menar, Metn-i Akaid, Nuru'l İzah, İzhar, Kuduri Şerif, and Talhis. All 55 Kuduri Şerif and Talhis source videos are uploaded to and verified through the preferred Cloudflare Worker. Telhis and Kuduri Şerif are separate lessons; the removed Uzdem heading and duplicate Telegram links are not shown. Five Telegram collections remain, including “Diğer kitaplar”; Mektubat Kırk Mana is provided only by its cloud-backed PDFs. Its single collection contains 479 source files (294 in Cilt 1, 80 in Cilt 2, and 105 in Cilt 3), with each file labeled by its source cilt and available to read or download.

The site deploys to Vercel Hobby. Emsile remains in the existing public Vercel Blob store; original course media uses Cloudflare R2 (`maktabah-course-videos`) with the smallest files as overflow in Blob. The existing KITAP Worker and Mektubat PDFs use the primary Cloudflare R2 bucket (`maktabah-kitab-videos`). The 308 PDFs from `KUMPULAN KITAP` are hosted separately in the third account's `maktabah-kitab-videos-third` bucket and served by its Worker; their manifest totals 6,231,559,729 bytes. The third-account uploader checks the Wrangler account, source sizes and MD5 hashes, skips already matching objects, then verifies each PDF through the Worker. The three media buckets belong to separate accounts; check each account's shared 10 GB-month free allowance before further uploads. For the third-account collection, run `node scripts/upload-kumpulan-kitap.js` with `KITAP_R2_FREE_CAPACITY_CONFIRMED=yes` and `KITAP_R2_AVAILABLE_FREE_BYTES` set to the confirmed free bytes. Deploy the site with `npm run site:deploy` after the required media has been verified. Never commit or share tokens or credentials.

The source KITAP videos (8,617,386,674 bytes) and Mektubat PDFs (162,093,280 bytes) are kept as originals in R2; the uploaders do not re-encode or reduce quality. The source folders should remain beside this project as `..\KITAP`, `..\mektubat kırk mana`, and `..\KUMPULAN KITAP`. R2's published free allowance is 10 GB-month per account, shared across buckets. The known objects fit within their respective account allocations, but this does not verify unrelated or unlisted bucket usage; check account usage before adding more data. Uploaders validate source sizes and MD5 hashes, upload resumably, and verify objects through their deployed Worker. Deploy the site only after required media is verified; do not use paid storage or claim unknown account usage is free.

The site shell is cached by a service worker. Available videos can be saved explicitly to IndexedDB for offline playback; progress and saved-video lists remain on the same browser/device and use its storage quota. Other Dersler collection links open Telegram invitations.


## Fitur Responsif Mobile, PWA & Desktop (Electron)

### 1. Mobile Responsif (<= 720px)
- **Zero Overflow:** 0 elemen meluap di semua viewport ponsel (320px, 360px, 375px, 390px, 414px) untuk semua rute `/quran` (Katalog, Mushaf, Tafsir, Reader Surah).
- **Aksesibilitas Touch Target:** Seluruh tombol aksi, tab, chip filter, tombol navigasi tafsir, dan kontrol mushaf memiliki ukuran minimal 44x44px.
- **Pencegahan Zoom iOS:** Semua field input, dropdown select, dan textarea menggunakan font minimal 16px.
- **Desktop Identik:** Tampilan desktop (>= 721px) 100% pixel-perfect tanpa perubahan.

### 2. Progressive Web App (PWA)
- Manifest PWA lengkap (`public/manifest.webmanifest`) dengan mode standalone, ikon lengkap (any & maskable), serta shortcuts Al-Qur'an, Katalog, dan Pelajaran.
- Service Worker terdaftar untuk caching halaman offline dan aset statis.

### 3. Aplikasi Desktop (Electron)
- Konfigurasi desktop Electron tersedia di `electron/main.cjs` dan `electron/preload.cjs`.
- Jalankan aplikasi desktop secara lokal:
  ```sh
  npm run electron:dev
  ```
