import assert from "node:assert/strict";
import test from "node:test";
import { parseTafsirReferences } from "../scripts/quran/tafsirMapping.js";

const source = { volume: 1, page: 42 };

test("mapsOnlyExplicitVerseReferences", () => {
  const pageText = [
    "Cüz: 1, Sûre: 2 BAKARA SURESİ 275",
    "Sûre: 2, Ayet: 255-257",
    "Surat: 2, Ayat: 258",
    "Bu paragraf ayetin numarasını açıkça belirtmiyor."
  ].join("\n");
  const segments = parseTafsirReferences(pageText, "tabari", source);

  assert.equal(segments.length, 2);
  assert.equal(segments[0].surah, 2);
  assert.equal(segments[0].ayahStart, 255);
  assert.equal(segments[0].ayahEnd, 257);
  assert.equal(segments[1].ayahStart, 258);
  assert.equal(segments[1].ayahEnd, 258);
});

test("preservesSourcePageAndRange", () => {
  const pageText = "Sûre: 2, Ayet: 255-257\nTefsir metni; özgün noktalama korunur.";
  const [segment] = parseTafsirReferences(pageText, "qurtubi", {
    volume: 4,
    page: 188
  });

  assert.deepEqual(segment, {
    sourceId: "qurtubi",
    surah: 2,
    ayahStart: 255,
    ayahEnd: 257,
    text: pageText,
    volume: 4,
    page: 188
  });
});

test("rejectsAmbiguousOrUnreferencedText", () => {
  const pageText = "Cüz: 1, Sûre: 2 BAKARA SURESİ 275\nTefsir açıklaması.";
  assert.deepEqual(parseTafsirReferences(pageText, "tabari", source), []);
  assert.deepEqual(parseTafsirReferences("   ", "tabari", source), []);

  assert.throws(() =>
    parseTafsirReferences("Sûre: 2, Ayet: 287", "tabari", source),
  /ayat|rujukan/u);
});

test("doesNotDuplicateRepeatedPassages", () => {
  const repeated = [
    "Sûre: 2, Ayet: 1\nTefsir metni yang sama.",
    "Sûre: 2, Ayet: 1\nTefsir metni yang sama."
  ].join("\n");
  const segments = parseTafsirReferences(repeated, "tabari", source);

  assert.equal(segments.length, 1);
});
