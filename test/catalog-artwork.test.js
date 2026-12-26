import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";

const artworkPath = new URL("../src/catalogArtwork.js", import.meta.url);
const artwork = existsSync(artworkPath) ? await import(artworkPath) : null;

function createDocument() {
  return {
    createElement(tagName) {
      const attributes = new Map();
      return {
        tagName,
        className: "",
        children: [],
        textContent: "",
        append(...children) {
          this.children.push(...children);
        },
        getAttribute(name) {
          return attributes.get(name) ?? null;
        },
        setAttribute(name, value) {
          attributes.set(name, value);
        }
      };
    }
  };
}

function findByClass(root, className) {
  if (root.className?.includes(className)) return root;
  for (const child of root.children ?? []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

test("book covers preserve long Arabic titles and are decorative", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const title = "تفسير الطبري: جامع البيان عن تأويل آي القرآن مع شرح الأسانيد";
  const cover = artwork.createBookCover(createDocument(), {
    title,
    subjectId: "tafsir",
    label: "TAFSIR"
  });
  const titleLayer = findByClass(cover, "catalog-book-cover-title");

  assert.equal(cover.getAttribute("aria-hidden"), "true");
  assert.match(cover.className, /has-long-title/u);
  assert.equal(titleLayer?.textContent, title);
  assert.equal(findByClass(cover, "catalog-book-cover-icon")?.textContent, "ت");
  assert.equal(findByClass(cover, "catalog-book-cover-tag")?.textContent, "TAFSIR");
  for (const layer of ["spine", "frame", "sheen", "content"]) {
    assert.ok(findByClass(cover, `catalog-book-cover-${layer}`), `missing cover ${layer}`);
  }
});

test("short cover titles retain their original artwork treatment", () => {
  const cover = artwork.createBookCover(createDocument(), {
    title: "مختصر القدوري",
    subjectId: "fikih-hukum-islam",
    label: "FIQH"
  });

  assert.doesNotMatch(cover.className, /has-long-title/u);
  assert.equal(findByClass(cover, "catalog-book-cover-icon")?.textContent, "ف");
  assert.equal(findByClass(cover, "catalog-book-cover-tag")?.textContent, "FIQH");
});

test("kitab and ders covers use portrait 2:3 faces with exact dynamic titles", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const kitab = artwork.createBookCover(createDocument(), {
    title: "5 Masalah Penting Seputar Salat",
    subjectId: "tanya-jawab-islam",
    kind: "kitab"
  });
  const ders = artwork.createDersCover(createDocument(), {
    title: "Nahwu — Pelajaran 12",
    subjectId: "nahwu"
  });

  assert.equal(kitab.getAttribute("data-ratio"), "2 / 3");
  assert.equal(ders.getAttribute("data-ratio"), "2 / 3");
  assert.equal(findByClass(kitab, "catalog-book-cover-title")?.textContent,
    "5 Masalah Penting Seputar Salat");
  assert.equal(findByClass(ders, "catalog-book-cover-title")?.textContent,
    "Nahwu — Pelajaran 12");
});

test("lesson cover labels resolve from their course identity", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const cover = artwork.createDersCover(createDocument(), {
    title: "Kitap Kafiyah",
    subjectId: "kafiyah"
  });

  assert.equal(findByClass(cover, "catalog-book-cover-icon")?.textContent, "ن");
  assert.equal(findByClass(cover, "catalog-book-cover-tag")?.textContent, "NAHWU");
});

test("book covers use stable, distinct palette colors for stable book identities", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const document = createDocument();
  const keys = ["book-0", "book-1", "book-2", "book-3"];
  const palettes = keys.map((paletteKey) =>
    artwork.createBookCover(document, { title: "Test", paletteKey }).getAttribute("data-palette")
  );

  assert.ok(palettes.every((palette) =>
    ["emerald", "ocean", "terracotta", "indigo", "amber", "teal"].includes(palette)
  ));
  assert.ok(new Set(palettes).size > 1);
  assert.equal(
    artwork.createBookCover(document, { title: "Changed title", paletteKey: "book-0" })
      .getAttribute("data-palette"),
    palettes[0]
  );
});

test("catalog hero artwork is decorative and identifies its catalog", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const hero = artwork.createCatalogHeroArt(createDocument(), "kitab");

  assert.equal(hero.getAttribute("aria-hidden"), "true");
  assert.equal(hero.getAttribute("data-catalog"), "kitab");
  assert.equal(hero.getAttribute("data-ratio"), "16 / 10");
  assert.equal(findByClass(hero, "catalog-hero-art-image")?.getAttribute("fetchpriority"), "high");
});

test("catalog hero mapping provides four distinct artwork assets", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  assert.deepEqual(
    ["kitab", "dersler", "quran", "hadis"].map((id) =>
      artwork.CATALOG_HERO_ASSETS[id]
    ),
    [
      "/images/illustrations/hero/hero-katalog-kitab-stitch.png",
      "/images/illustrations/hero/hero-dersler-stitch.png",
      "/images/illustrations/hero/hero-al-quran-stitch.png",
      "/images/illustrations/hero/hero-hadits.svg"
    ]
  );
});
