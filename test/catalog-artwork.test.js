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
  const title = "تفسير الطبري: جامع البيان عن تأويل آي القرآن";
  const cover = artwork.createBookCover(createDocument(), { title, subjectId: "tafsir" });
  const titleLayer = findByClass(cover, "title");

  assert.equal(cover.getAttribute("aria-hidden"), "true");
  assert.equal(titleLayer?.textContent, title);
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
  assert.equal(findByClass(kitab, "title")?.textContent,
    "5 Masalah Penting Seputar Salat");
  assert.equal(findByClass(ders, "title")?.textContent,
    "Nahwu — Pelajaran 12");
});

test("book covers use one consistent green palette across subjects", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const document = createDocument();
  const subjects = ["hadis", "tafsir", "quran", "bahasa-arab"];
  const palettes = subjects.map((subjectId) =>
    artwork.createBookCover(document, { title: "Test", subjectId }).getAttribute("data-palette")
  );

  assert.deepEqual(palettes, subjects.map(() => "green"));
});

test("catalog hero artwork is decorative and identifies its catalog", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  const hero = artwork.createCatalogHeroArt(createDocument(), "kitab");

  assert.equal(hero.getAttribute("aria-hidden"), "true");
  assert.equal(hero.getAttribute("data-catalog"), "kitab");
});

test("catalog hero mapping provides four distinct artwork assets", () => {
  assert.ok(artwork, "expected the shared catalog artwork module");
  assert.deepEqual(
    ["kitab", "dersler", "quran", "hadis"].map((id) =>
      artwork.CATALOG_HERO_ASSETS[id]
    ),
    [
      "/images/illustrations/hero/hero-katalog-kitab.svg",
      "/images/illustrations/hero/hero-dersler.svg",
      "/images/illustrations/hero/hero-al-quran.svg",
      "/images/illustrations/hero/hero-hadits.svg"
    ]
  );
});
