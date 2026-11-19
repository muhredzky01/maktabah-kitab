import assert from "node:assert/strict";
import test from "node:test";
import { loadCatalogBooksFromUrls } from "../src/catalogLoader.js";

test("catalog loader fetches both catalogs and preserves reviewed local outlines", async () => {
  const requestedUrls = [];
  const books = await loadCatalogBooksFromUrls({
    catalogUrl: "/books.json",
    localKitapUrl: "/local-kitap.json",
    fetchImpl: async (url) => {
      requestedUrls.push(url);
      return {
        ok: true,
        async json() {
          return url === "/books.json"
            ? [{ id: "drive-book", title: "Tafsir Ibnu Katsir", category: "Tafsir", path: ["Tafsir"] }]
            : [{
              id: "local-book",
              title: "Tafsir pilihan",
              category: "Tafsir",
              outline: [{ title: "Bab pertama", page: 1 }],
              outlineSource: "pdf-outline"
            }];
        }
      };
    }
  });

  assert.deepEqual(new Set(requestedUrls), new Set(["/books.json", "/local-kitap.json"]));
  assert.equal(books.length, 2);
  assert.equal(books[0].id, "drive-book");
  assert.equal(books[1].outlineAvailable, true);
  assert.equal("outline" in books[1], false);
  assert.equal("outlineSource" in books[1], false);
});

test("catalog loader reports a failed catalog request instead of returning partial data", async () => {
  await assert.rejects(
    loadCatalogBooksFromUrls({
      catalogUrl: "/books.json",
      localKitapUrl: "/local-kitap.json",
      fetchImpl: async (url) => ({
        ok: url !== "/local-kitap.json",
        status: 503,
        async json() {
          return [];
        }
      })
    }),
    /local-kitap\.json.*503/i
  );
});
