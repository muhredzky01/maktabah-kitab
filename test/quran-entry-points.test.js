import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { translationMessages } from "../src/i18n.js";

const mainSource = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
const derslerSource = await readFile(new URL("../dersler.html", import.meta.url), "utf8");
const quranMainSource = await readFile(
  new URL("../src/quran/main.js", import.meta.url),
  "utf8"
);

test("The Quran is a first-class navigation destination inside the shared shell", () => {
  assert.match(
    mainSource,
    /<a href="\/quran">(?:<svg[\s\S]*?<\/svg>)?<span data-i18n="quran\.navigation">/u
  );
  assert.match(mainSource, /class="quran-entry-card" href="\/quran"/u);
  assert.match(mainSource, /id="quran-main"/u);
  assert.match(mainSource, /import\("\.\/quran\/main\.js"\)/u);
  assert.match(mainSource, /quranController = mountQuran\(/u);
});

test("The Quran bundle and stylesheet are lazy and never preloaded globally", () => {
  assert.match(
    mainSource,
    /if \(isQuranPath\) \{[\s\S]*?import\("\.\/quran\/main\.js"\)/u
  );
  assert.doesNotMatch(mainSource, /^import .*quran/imu);
  assert.match(mainSource, /import\("\.\/quran\/quran\.css"\)/u);
  // The stylesheet must be awaited together with the module before mounting.
  assert.match(
    mainSource,
    /Promise\.all\(\[\s*import\("\.\/quran\/quran\.css"\),\s*import\("\.\/quran\/main\.js"\)\s*\]\)/u
  );
});

test("The Ayat Kursi shortcut opens the verse itself", () => {
  assert.match(
    quranMainSource,
    /promotedAyahBySurah: QURAN_PROMOTED_AYAH_BY_SURAH/u
  );
  assert.match(quranMainSource, /QURAN_PROMOTED_AYAH_BY_SURAH = \{ 2: 255 \}/u);
});

test("The Dersler header exposes the same Quran destination", () => {
  assert.match(
    derslerSource,
    /<a href="\/quran">(?:<svg[\s\S]*?<\/svg>)?<span data-i18n="quran\.navigation">/u
  );
});

test("The Quran subject filter keeps legacy results and adds a highlight card", () => {
  assert.match(mainSource, /function makeQuranSubjectHighlight\(\)/u);
  assert.match(
    mainSource,
    /bookGrid\.replaceChildren\(\);\s*if \(selectedSubjectId === "quran"\) \{\s*bookGrid\.append\(makeQuranSubjectHighlight\(\)\);/u
  );
  assert.match(mainSource, /quran\.subjectHighlight\.action/u);
});

test("The Quran module never renders a second header or footer", () => {
  for (const source of [quranMainSource]) {
    assert.doesNotMatch(source, /class="site-header"/u);
    assert.doesNotMatch(source, /class="site-footer"/u);
    assert.doesNotMatch(source, /<header class="site-header"/u);
  }
});

test("Quran entry-point copy exists in every supported locale", () => {
  const keys = [
    "quran.navigation",
    "quran.entry.title",
    "quran.entry.description",
    "quran.entry.cta",
    "quran.subjectHighlight.title",
    "quran.subjectHighlight.text",
    "quran.subjectHighlight.action",
    "quran.continue.title",
    "quran.continue.action",
    "quran.notFound.title",
    "quran.notFound.action",
    "quran.reader.back",
    "quran.attribution"
  ];

  for (const locale of ["id", "tr", "en", "ar"]) {
    for (const key of keys) {
      assert.equal(typeof translationMessages[locale][key], "string", `${locale}.${key}`);
      assert.ok(translationMessages[locale][key].length, `${locale}.${key}`);
    }
  }
});

test("Quran reader copy credits the verified text and translation sources", () => {
  assert.match(
    translationMessages.id["quran.attribution"],
    /Tanzil\.net/u
  );
  assert.match(
    translationMessages.id["quran.attribution"],
    /Kementerian Agama RI/u
  );
  assert.match(
    translationMessages.en["quran.attribution"],
    /Tanzil\.net/u
  );
  assert.match(
    translationMessages.en["quran.attribution"],
    /Ministry of Religious Affairs/u
  );
});
