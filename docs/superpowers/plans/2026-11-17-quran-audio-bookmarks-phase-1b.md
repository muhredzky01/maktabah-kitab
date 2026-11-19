# Katalog Al-Qur'an — Fase 1B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Phase 1B (Audio and Bookmarks) of the Quran module in Maktabah Kitab, as specified in `PRD-TERPADU-AL-QURAN.md`. This includes ayah-by-ayah audio playback with sequential auto-advance, active ayah highlighting, reciter selection via the official Quran Foundation Audio API endpoints, accessible controls (`aria-live`, keyboard navigation), and ayah bookmarking (storing only `surah:ayah` keys in guest storage `mk:quran:bookmarks` and integrating with the Maktabah Saved counter/system).

**Architecture:** 
- Server (`server/quran/provider.js`, `server/quran/handlers.js`, `api/quran/resources/recitations.js`, `api/quran/surah/[chapterId].js`):
  - Add `GET /content/api/v4/resources/recitations?language=id` in provider to fetch list of reciters.
  - Support `audio` query parameter (recitation ID) in `getSurahVerses` and handler so verses return audio URL per ayah.
  - Add API route `/api/quran/resources/recitations`.
- Browser API (`src/quran/api.js`):
  - Add `recitations()` method to `createQuranApi()`.
  - Pass `reciterId` in `verses(surah, page, { reciterId })`.
- Storage (`src/quran/storage.js`):
  - Add `readBookmarks()`, `addBookmark(key)`, `removeBookmark(key)`, `isBookmarked(key)` to `createQuranStore` using key `mk:quran:bookmarks`.
  - Ensure storage stores only `{ key: "surah:ayah", ts: string }` and gracefully handles unavailable localStorage.
  - Add `reciterId` setting validator to `settings`.
- Audio Player & Active Highlighting (`src/quran/audio.js`, `src/quran/reader.js`):
  - Single `<audio>` element with `preload="none"`, no autoplay.
  - Play, pause, stop, sequential play next ayah.
  - Active ayah visually highlighted using Maktabah design tokens.
  - Audio failure surfaces non-disruptive feedback without affecting reader text.
  - Accessible controls (`aria-live` for status announcements, keyboard operable).
- Reader & UI Integration (`src/quran/reader.js`, `src/quran/main.js`, `src/quran/quran.css`, `src/i18n.js`):
  - Add play button and bookmark toggle button to each `quran-ayah` block.
  - Add reciter selector in reader header/settings.
  - Add bottom sticky mini-player for current playback state.
  - Sync bookmarks count with header Saved counter if on Quran route.

**Tech Stack:** JavaScript ES modules, Vite, Node's built-in test runner (`node --test`), Vercel Functions.

---

### Task 1: Server and API client support for Recitations and Verse Audio

**Files:**
- Modify: `server/quran/provider.js`
- Modify: `server/quran/handlers.js`
- Create: `api/quran/resources/recitations.js`
- Modify: `src/quran/api.js`
- Modify: `test/quran-provider.test.js`
- Modify: `test/quran-handlers.test.js`
- Modify: `test/quran-api-client.test.js`

- [x] **Step 1: Write failing tests** for `provider.getRecitations()`, `provider.getSurahVerses(chapterId, page, { reciterId })`, `handlers.recitations()`, and `api.recitations()`.
- [x] **Step 2: Run** tests to verify they fail as expected.
- [x] **Step 3: Implement** `getRecitations()` and `reciterId` parameter in `provider.js`.
- [x] **Step 4: Implement** `recitations()` handler in `handlers.js` and route in `api/quran/resources/recitations.js`. Update `mapVerse` to include `audio: { url }` if present in upstream verse.
- [x] **Step 5: Implement** `recitations()` and audio option in `src/quran/api.js`.
- [x] **Step 6: Run** `node --test test/quran-provider.test.js test/quran-handlers.test.js test/quran-api-client.test.js` to ensure all pass.

---

### Task 2: Quran Store Ayah Bookmarking and Reciter Preference

**Files:**
- Modify: `src/quran/storage.js`
- Modify: `test/quran-storage.test.js`

- [x] **Step 1: Write failing tests** in `test/quran-storage.test.js` for `readBookmarks()`, `addBookmark(key)`, `removeBookmark(key)`, `isBookmarked(key)`, validation (only valid `surah:ayah` keys allowed, max count bound, no text stored), and `reciterId` setting in `settings`.
- [x] **Step 2: Run** `node --test test/quran-storage.test.js` to verify test failures.
- [x] **Step 3: Implement** bookmark methods and `reciterId` setting validator in `src/quran/storage.js`.
- [x] **Step 4: Run** `node --test test/quran-storage.test.js` to verify all pass.

---

### Task 3: Audio Player Core Module

**Files:**
- Create: `src/quran/audio.js`
- Create: `test/quran-audio.test.js`

- [x] **Step 1: Write failing tests** for `createQuranAudioPlayer()`:
  - Manages single `<audio>` element with `preload="none"`.
  - Methods: `playAyah(verseKey, audioUrl)`, `pause()`, `resume()`, `stop()`.
  - Callbacks/events: `onStateChange({ status, currentVerseKey, error })`, `onAyahEnded(currentVerseKey)`.
  - Sequential playback handling when given a queue/playlist or `onAyahEnded` trigger.
  - Safe error handling (invalid URL, network error) reporting error without crashing.
- [x] **Step 2: Run** `node --test test/quran-audio.test.js` to verify failure.
- [x] **Step 3: Implement** `src/quran/audio.js`.
- [x] **Step 4: Run** `node --test test/quran-audio.test.js` to verify all pass.

---

### Task 4: Reader UI Integration (Ayah Audio, Bookmark Buttons, Mini-Player, Highlighting)

**Files:**
- Modify: `src/quran/reader.js`
- Modify: `src/quran/quran.css`
- Modify: `src/i18n.js`
- Modify: `test/quran-reader.test.js`

- [x] **Step 1: Write failing reader tests** for:
  - Play button per ayah: clicks trigger `onPlayAyah(verse)`.
  - Active ayah highlight: verse element receives `is-active-audio` class and `aria-current="true"`.
  - Bookmark button per ayah: displays saved state, clicks trigger `onToggleBookmark(verseKey)`.
  - Sticky mini-player component with play/pause/stop buttons, active verse key label, and `aria-live="polite"` status updates.
  - Reciter selection support in reader preferences / header.
- [x] **Step 2: Run** `node --test test/quran-reader.test.js` to verify failure.
- [x] **Step 3: Add** localized strings in `src/i18n.js` for Indonesian, Turkish, English, Arabic (e.g. `quran.audio.play`, `quran.audio.pause`, `quran.audio.stop`, `quran.audio.loading`, `quran.audio.error`, `quran.audio.reciter`, `quran.bookmark.add`, `quran.bookmark.remove`, `quran.bookmark.saved`).
- [x] **Step 4: Implement** ayah play & bookmark buttons, sticky mini-player, active highlighting, and reciter picker in `src/quran/reader.js`.
- [x] **Step 5: Style** audio controls, active ayah highlight, and mini-player in `src/quran/quran.css` using Maktabah tokens.
- [x] **Step 6: Run** `node --test test/quran-reader.test.js` to verify all pass.

---

### Task 5: End-to-End Orchestration in `src/quran/main.js` and Saved Counter Sync

**Files:**
- Modify: `src/quran/main.js`
- Modify: `test/quran-routes.test.js`
- Modify: `docs/quran-api-setup.md`

- [x] **Step 1: Write failing tests** for audio coordination in `mountQuran` (connecting audio player, auto-playing next ayah in surah, bookmarking updates store and UI).
- [x] **Step 2: Wire up** `createQuranAudioPlayer` and bookmark store operations in `src/quran/main.js`.
- [x] **Step 3: Connect** bookmark count with shell Saved counter if available.
- [x] **Step 4: Document** recitations endpoint in `docs/quran-api-setup.md`.
- [x] **Step 5: Run** all tests: `npm test`.
- [x] **Step 6: Build** project: `npm run build` and ensure clean build with zero regressions.
