import assert from "node:assert/strict";
import test from "node:test";
import { loadCatalogBooksFromUrl } from "../src/catalogLoader.js";

test("catalog loader fetches the curated catalog", async () => {
  let requestedUrl;
  const books = await loadCatalogBooksFromUrl({
    catalogUrl: "/catalog.json",
    fetchImpl: async (url) => {
      requestedUrl = url;
      return {
        ok: true,
        async json() { return [{ id: "book-1", title: "Tafsir Ibnu Katsir" }]; }
      };
    }
  });

  assert.equal(requestedUrl, "/catalog.json");
  assert.deepEqual(books, [{ id: "book-1", title: "Tafsir Ibnu Katsir" }]);
});

test("catalog loader reports a failed catalog request instead of returning partial data", async () => {
  await assert.rejects(
    loadCatalogBooksFromUrl({
      catalogUrl: "/catalog.json",
      fetchImpl: async () => ({
        ok: false,
        status: 503,
        async json() { return []; }
      })
    }),
    /catalog\.json.*503/i
  );
});

test("catalog loader rejects a malformed catalog payload", async () => {
  await assert.rejects(
    loadCatalogBooksFromUrl({
      catalogUrl: "/catalog.json",
      fetchImpl: async () => ({
        ok: true,
        async json() { return { books: [] }; }
      })
    }),
    /Katalog kitab tidak valid/
  );
});
