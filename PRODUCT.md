# Maktabah Kitab

An Indonesian-language digital library catalog for discovering and reading kitab from the two public Google Drive collections supplied for this project.

## Product truth

- The latest successful sync indexed 1,910 unique books from 334 publicly listed Drive folders. Curation retains 1,870 Drive entries; of the 170 formerly marked “needs review,” 131 are assigned to approved subjects and 39 are excluded. Review decisions use titles, source folders, and selectable PDF text where available, not complete visual review of each PDF. Text extraction found usable text in 63 files, no extractable text in 102, and failed on 5, so scanned and failed files remain unverified by content. The separate `KUMPULAN KITAP` source contributes 308 more catalog entries (2,178 combined). Exclusions are implemented in `src/catalogExclusions.js`, including prohibited subject categories and curated titles.
- Excluded books remain untouched in Google Drive. The catalog sync reapplies the exclusion and subject-classification policies before writing the web index.
- The sync also skips the film collection, promotional/group-invite folders, and files advertising access or copying services; Drive books retain their preview and download links. The 308 local PDFs use the third-account Cloudflare Worker for online reading and downloads.
- Language labels come from explicit source-folder names, not inspection of PDF contents. In the latest sync, 63 records were identifiable as Arabic and 1,847 remain unverified; no Indonesian- or English-language folder labels were found.
- The site-language selector controls the interface only; book language is descriptive metadata, not a catalog filter. Book-language metadata that is not verified remains labeled as such. Recognized Indonesian display titles receive spelling/readability cleanup in the UI only; source titles, filenames, URLs, and PDF contents remain unchanged.
- All 12 approved study subjects are available as quick filters above the results. Selecting a subject shows every matching title in a compact list without pagination; the unfiltered catalog remains paginated in batches of 48.
- Categories use the containing Drive folder name. Other source metadata is preserved as the breadcrumb path.
- The catalog, reader, and Dersler interface are available in Indonesian, Turkish, English, and Arabic. Arabic uses right-to-left page direction; kitab titles, category names, source paths, and course/collection names remain in their original spelling.
- `npm run sync:catalog` refreshes the local index from publicly accessible Drive listings, follows continuation pages for large folders, and fails instead of replacing it with a partial index if a folder cannot be read.

## Primary tasks

Search and filter the catalog, browse in grid or list form, save titles locally, and read the original PDF in a responsive reader. Use an in-app contents list only when verified outline metadata exists; otherwise open the original PDF to use its own navigation if available.

## Al-Qur'an reader (in development)

- The selected design is a native reader with Arabic Quran and Indonesian translation per ayah, starting at Al-Fatihah. The translation source is `id.indonesian.txt`, attributed in its header to the Indonesian Ministry of Religious Affairs and Tanzil.net.
- Tafsir is a separate page-based reader for Al-Qurthubi, Ath-Thabari, and Ibnu Katsir, with Ibnu Katsir selected by default. Readers navigate tafsir by source volume and page; the app does not infer a tafsir-page relationship to the current ayah.
- The original PDFs for Al-Qurthubi, Ath-Thabari, and Ibnu Katsir are local static runtime assets. The tafsir reader displays the source PDFs directly; it does not display extracted text or OCR. Unavailable volumes or parts are omitted rather than represented by a broken PDF link.
- The owner confirms permission to publish/redistribute the supplied Indonesian translation and tafsir materials on this site. The permission documents have not been attached or independently reviewed.

## Dersler video and Telegram collections

The separate Dersler page contains eight Emsile video lessons, 141 numbered source lessons across Kafiyah (75), Awamil (17), Maksud (29), and Bina (20), and 219 numbered KITAP lesson entries across Alaka (12), Amali (18), İsagoci (14), Menar (18), Metn-i Akaid (20), Nuru'l İzah (15), İzhar (67), Kuduri Şerif (22), and Talhis (33): 368 entries total. All 55 Kuduri Şerif and Talhis source MP4s are verified and playable from the preferred Cloudflare Worker. Five Telegram resources remain after removing invitations duplicated by cloud-backed lessons; they include “Diğer kitaplar.” Mektubat Kırk Mana Telegram invitations are removed because its cloud-backed PDFs remain available in the catalog. The removed Uzdem group heading and duplicate cloud-backed Telegram entries are not shown. Emsile lesson labels follow the user's supplied durations: 23:03, 22:14, 23:37, 17:23, 19:21, 17:37, 15:00, and 19:36. The supplied Emsile MP4 files are served directly from a public Vercel Blob store and play in the page.

The four original course lists use their source-numbered MP4 files. Kafiyah now includes lessons 1–75, including the user-supplied lesson 55, served from the third Cloudflare account's R2 Worker. All 164 KITAP lessons are served through the dedicated Cloudflare R2 Worker. The same Worker serves the 479 original Mektubat Kırk Mana PDFs: 294 in Cilt 1, 80 in Cilt 2, and 105 in Cilt 3. The interface presents them in one Mektubat Kırk Mana collection, labels each file with its source cilt, and paginates across all files in batches of 20. Number-only filenames display as “Mektub N”; special titles retain their source name, and original object keys and download filenames remain unchanged. The combined known KITAP video and PDF data is 8,779,479,954 bytes. R2's 10 GB-month free allowance is account-wide and shared across buckets; this figure covers the known KITAP objects, not any unaccounted usage.

Other Telegram collections remain external, may be private or expired, and their contents are unverified. No instructors, schedules, ratings, or descriptions are invented.

## Offline availability

Drive catalog books retain their original remote PDF links; their files are not bundled in the site deployment and are not offered for offline saving. The 308 `KUMPULAN KITAP` PDFs, 479 Mektubat Kırk Mana PDFs, and KITAP videos are served from their dedicated R2 Workers and can be read or played online; public media URLs can be accessed by anyone. No paid overage is authorized. The site shell is cached by a service worker. A reader can explicitly save an eligible PDF or available video to IndexedDB; the site never downloads the whole collection automatically. Unsaved Cloudflare PDFs open online with progressive range loading, so saving the complete file is not a prerequisite for the first page. Saved files, continue-watching progress, and saved-video lists are local to the same browser and device; browser quota and eviction policies apply.

## Reader integrity

- The original PDF remains available and is never silently replaced by extracted text.
- For general kitab reading, a reflowed text edition may be shown only when processing and display permission are explicit, every source page is present, and every page has human-review status.
- Unreviewed extraction/OCR remains unavailable for general kitab reading. The separate Al-Qur'an tafsir feature uses original local PDFs and does not use OCR.
- Verified PDF outlines are available for 154 of the 308 `KUMPULAN KITAP` PDFs. Their contents are extracted from embedded PDF outline metadata, loaded only when a book opens, and displayed 100 entries at a time with title search and pagination. The remaining 145 PDFs have no usable embedded outline; 9 *Hılyetül Evliya* volumes could not be verified because their PDF page trees are malformed. Those books continue to use the original PDF navigation when available. No complete contents list is claimed for all 309 source files.
- Cloudflare-backed PDFs render in a continuous vertical reader. The first page is rendered before nearby pages are queued; pages close to the visible area are rendered on demand and distant canvases are released to keep memory bounded. Jumping to a verified contents entry scrolls the reader to its page. The reader does not download or render every page at open time.
- Current catalog entries contain no human-reviewed reflowed text editions. Until approved content is supplied, the reader uses the original PDF and states that a reflowed edition is unavailable.
- Outline entries must come from PDF outline metadata or human-reviewed contents data; titles and page numbers are never inferred for display.

## Out of scope

Backend accounts, cloud sync, fabricated reviews/ratings, and claims that the sources are comprehensive or rights-cleared.
