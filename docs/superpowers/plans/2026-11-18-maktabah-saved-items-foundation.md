# Maktabah Saved Items Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a durable, typed browser-local saved-item store and use it for the Kitab catalog, shared saved list, and global saved count without losing legacy saves.

**Architecture:** Add one versioned localStorage module for catalog-level entities. The shared list resolves titles and open actions through type-specific adapters; it does not persist rendered text or replace domain-specific progress, Quran ayah bookmarks, or offline media. Adapters read legacy favorites without deleting their source records.

**Tech Stack:** Vanilla JavaScript ES modules, Web Storage, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-18-maktabah-catalog-standardization-design.md`

## Global Constraints

- Use the current Maktabah shell, tokens, components, localization, and PDF reader wherever technically compatible.
- The global count covers catalog-level saved items across all four areas; individual Quran ayah bookmarks remain separate.
- Preserve existing local data and behavior; do not create progress percentages without valid underlying data.
- Do not add a dependency, deploy, or change global navigation, language, dark mode, Quran text, or translation.

## Review Focus

- Malformed or unavailable localStorage must surface an error rather than appear as an empty successful list; test `listSavedItems` with invalid JSON and a throwing storage adapter.
- Equal IDs in different domains must remain distinct; test `setSavedItem` with `book:42` and `quran-surah:42`.
- Repeated save/unsave calls must be idempotent; test toggling the same typed ID twice.
- Legacy saves must remain readable after import; test the adapter leaves its original storage value intact.
- Quran ayah bookmark records must not count as catalog items; test the allowed item types reject an ayah bookmark type.

---

### Task 1: Versioned saved-item store

**Files:**
- Create: `src/savedItems.js`
- Test: `test/saved-items.test.js`

**Interfaces:**
- `listSavedItems(storage = globalThis.localStorage) -> SavedItem[]`
- `isSavedItem(type, id, storage = globalThis.localStorage) -> boolean`
- `setSavedItem(item, saved, storage = globalThis.localStorage) -> SavedItem[]`
- `importLegacySavedItems(items, storage = globalThis.localStorage) -> SavedItem[]`
- `SavedItem`: `{ type, id, savedAt }`; `type` is one of `book`, `quran-surah`, `quran-juz`, `dersler-item`, `belajar-book`; `id` is a nonempty stable string; `savedAt` is a finite timestamp.

- [x] **Step 1: Write focused failing tests** for versioned empty state, malformed JSON/storage errors, type+ID namespacing, idempotent set/remove, and non-destructive legacy import.
- [x] **Step 2: Run the tests and confirm they fail** with missing exports: `node --test test/saved-items.test.js`.
- [x] **Step 3: Implement the store** using key `maktabah-saved-items-v1`, schema `{ version: 1, items: SavedItem[] }`, validation at read/write boundaries, and explicit errors for storage/parse failures.
- [x] **Step 4: Run `node --test test/saved-items.test.js`** and confirm all focused cases pass.

### Task 2: Kitab catalog and global count

**Files:**
- Modify: `src/main.js`
- Modify: `src/catalog.js`
- Test: `test/catalog-saved-items.test.js`

**Interfaces:**
- Consumes: `listSavedItems`, `isSavedItem`, `setSavedItem`, `importLegacySavedItems` from Task 1.
- Produces: Kitab save actions write `book` items keyed by the existing stable catalog ID; the existing global count reads the shared store.

- [ ] **Step 1: Add failing tests** `catalog_save_uses_stable_book_id`, `catalog_save_updates_global_count`, `shared_saved_list_resolves_each_item_type`, and `legacy_book_saves_remain_available_after_import`.
- [ ] **Step 2: Run `node --test test/catalog-saved-items.test.js`** and confirm the new shared-store assertions fail.
- [ ] **Step 3: Adapt catalog save/read, the global count, and saved list** to the shared store. Resolve each row's label and open action from its type adapter; preserve legacy storage during migration and show an explicit unavailable state for unresolved IDs instead of fabricated metadata.
- [ ] **Step 4: Run focused tests, `npm test`, and `npm run build`**; confirm book search/filter/sort/pagination and saved-item state still work.

## Execution order

Complete Task 1 before Task 2. Quran, Dersler, and Belajar plans consume this exact storage interface and should not introduce competing saved-item keys.
