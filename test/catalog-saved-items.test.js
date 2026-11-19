import assert from "node:assert/strict";
import test from "node:test";

test("saved item presentation resolves every supported catalog type", async () => {
  const { resolveSavedItemPresentation } = await import("../src/savedItemCatalog.js");
  const book = { id: "book-1", title: "Test book" };

  assert.deepEqual(
    resolveSavedItemPresentation({ type: "book", id: book.id }, [book]),
    { title: "Test book", href: null, available: true }
  );
  assert.deepEqual(
    resolveSavedItemPresentation({ type: "quran-surah", id: "1" }, []),
    { title: null, href: "/quran/surah/1", available: true }
  );
  assert.deepEqual(
    resolveSavedItemPresentation({ type: "quran-juz", id: "2" }, []),
    { title: null, href: "/quran/juz/2", available: true }
  );
  assert.deepEqual(
    resolveSavedItemPresentation({ type: "dersler-item", id: "video:video-1" }, []),
    { title: null, href: "/dersler.html?saved=1", available: true }
  );
  assert.deepEqual(
    resolveSavedItemPresentation({ type: "belajar-book", id: "quduri" }, []),
    { title: null, href: "/mutaalaa.html#quduri", available: true }
  );
});

test("saved book presentation reports removed catalog IDs as unavailable", async () => {
  const { resolveSavedItemPresentation } = await import("../src/savedItemCatalog.js");

  assert.deepEqual(
    resolveSavedItemPresentation({ type: "book", id: "removed-book" }, []),
    { title: null, href: null, available: false }
  );
});

test("catalog count and Kitab save controls use the shared saved-item store", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");

  assert.match(source, /import\s*\{[^}]*setSavedItem[^}]*\}\s*from\s*"\.\/savedItems\.js"/su);
  assert.match(source, /sharedSavedItems\.length/u);
  assert.match(source, /toggleSavedItem\(\{\s*type:\s*"book",\s*id,\s*savedAt:/u);
});
