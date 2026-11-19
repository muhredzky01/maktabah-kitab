import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  parseQuranText,
  validateQuranSources,
  validateQuranText
} from "../scripts/quran/sourceData.js";
import {
  includeCachedOcrPartsForMissingPdfs,
  inspectPdfOnlyPart,
  processPartsConcurrently
} from "../scripts/build-quran-data.mjs";
import { parseTanzilMetadata } from "../scripts/quran/metadataData.js";
import { parseTranslationText } from "../scripts/quran/translationData.js";
import * as staticDataset from "../scripts/quran/staticDataset.js";
import { splitSourceBasmalah } from "../src/quran/verseText.js";

const ANCHOR_COUNTS = new Map([
  [1, 7],
  [2, 286],
  [36, 83],
  [67, 30],
  [112, 4],
  [114, 6]
]);

function validDataset() {
  const counts = Array.from({ length: 114 }, () => 54);
  for (const [surah, count] of ANCHOR_COUNTS) counts[surah - 1] = count;
  for (let surah = 1, reductions = 0; surah <= 114 && reductions < 12; surah += 1) {
    if (!ANCHOR_COUNTS.has(surah)) {
      counts[surah - 1] -= 1;
      reductions += 1;
    }
  }
  return {
    surahs: counts.map((count, index) => ({
      id: index + 1,
      verses: Array.from({ length: count }, (_, verseIndex) => ({
        n: verseIndex + 1,
        ar: `آية ${index + 1}:${verseIndex + 1}`
      }))
    }))
  };
}

async function readQuranSource(name) {
  return readFile(fileURLToPath(new URL(`../scripts/quran/sources/${name}`, import.meta.url)), "utf8");
}

function createOnePagePdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R >>",
    "<< /Length 0 >>\nstream\nendstream"
  ];
  let contents = "%PDF-1.4\n";
  const offsets = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(contents, "ascii"));
    contents += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(contents, "ascii");
  contents += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    contents += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  contents += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(contents, "ascii");
}

test("processesTafsirPartsConcurrentlyAndPreservesInventoryOrder", async () => {
  let activeWorkers = 0;
  let peakWorkers = 0;
  const results = await processPartsConcurrently(
    [1, 2, 3, 4],
    2,
    async () => ({ async terminate() {} }),
    async (part) => {
      activeWorkers += 1;
      peakWorkers = Math.max(peakWorkers, activeWorkers);
      await new Promise((resolve) => setTimeout(resolve, 5));
      activeWorkers -= 1;
      return part * 10;
    }
  );

  assert.equal(peakWorkers, 2);
  assert.deepEqual(results, [10, 20, 30, 40]);
});

test("terminatesTafsirWorkersWhenPartProcessingFails", async () => {
  let terminated = false;
  await assert.rejects(
    processPartsConcurrently(
      [1],
      1,
      async () => ({ async terminate() { terminated = true; } }),
      async () => {
        throw new Error("part failed");
      }
    ),
    /part failed/u
  );
  assert.equal(terminated, true);
});

test("reusesValidCachedOcrPartsWhenSourcePdfsAreMissing", async () => {
  const directory = await mkdtemp(join(tmpdir(), "quran-missing-source-cache-"));
  const cachedPart = {
    sourceId: "qurtubi",
    volume: 2,
    part: 1,
    sourceFile: "Tafsir Al Qurthubi Jilid 2.pdf",
    sourceSha256: "d".repeat(64),
    pages: [{
      pdfPage: 1,
      text: "Qurthubi page text",
      method: "ocr",
      confidence: 82,
      quality: "readable"
    }]
  };
  try {
    const volumeDirectory = join(directory, "qurtubi", "v2");
    await mkdir(volumeDirectory, { recursive: true });
    await writeFile(join(volumeDirectory, "part1.json"), JSON.stringify(cachedPart), "utf8");

    const parts = await includeCachedOcrPartsForMissingPdfs([
      { sourceId: "qurtubi", volume: 1, part: 1, filePath: "qurtubi-v1.pdf" }
    ], directory);

    assert.deepEqual(parts, [
      { sourceId: "qurtubi", volume: 1, part: 1, filePath: "qurtubi-v1.pdf" },
      {
        sourceId: "qurtubi",
        volume: 2,
        part: 1,
        sourceFile: "Tafsir Al Qurthubi Jilid 2.pdf",
        sourceSha256: "d".repeat(64),
        pageCount: 1
      }
    ]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("parsesSurahAyahTextWithoutChangingArabic", () => {
  const arabic = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";
  const parsed = parseQuranText(`1|1|${arabic}\r\n1|2|ٱلْحَمْدُ لِلَّهِ\r\n`);

  assert.deepEqual(parsed.surahs, [{
    id: 1,
    verses: [
      { n: 1, ar: arabic },
      { n: 2, ar: "ٱلْحَمْدُ لِلَّهِ" }
    ]
  }]);
  assert.match(parsed.sourceSha256, /^[a-f0-9]{64}$/u);
});

test("parsesTranslationWithoutChangingVerseText", async () => {
  const parsed = parseTranslationText(await readQuranSource("id.indonesian.txt"));

  assert.equal(parsed.surahs.length, 114);
  assert.equal(parsed.surahs.reduce((count, surah) => count + surah.verses.length, 0), 6236);
  assert.equal(parsed.surahs[0].verses[0].tr, "Dengan menyebut nama Allah Yang Maha Pemurah lagi Maha Penyayang.");
  assert.equal(parsed.surahs[1].verses[141].n, 142);
  assert.equal(parsed.surahs[113].verses[5].tr, "dari (golongan) jin dan manusia.");
  assert.equal(parsed.sourceSha256, "f5044e5de517646ac056d0c32843a61b4e7d07d47e941f7835b0412400b40473");
  assert.equal(parsed.recordSha256, "b7741eaef7d43256c718a71e0adfa9cd368125db5cd37b97aa52fa36c5bb63c8");
});

test("rejectsMalformedDuplicateMissingAndOutOfOrderTranslations", async () => {
  const source = await readQuranSource("id.indonesian.txt");
  const firstRecord = source.split(/\r?\n/u)[0];

  assert.throws(
    () => parseTranslationText(source.replace(firstRecord, `${firstRecord}\n${firstRecord}`)),
    /urutan/iu
  );
  assert.throws(
    () => parseTranslationText(source.replace(/^1\|1\|/u, "1|2|")),
    /urutan/iu
  );
  assert.throws(
    () => parseTranslationText(source.replace(/^1\|1\|.*(?:\r?\n)/u, "")),
    /urutan/iu
  );
  assert.throws(
    () => parseTranslationText(source.replace(/^1\|1\|/u, "invalid|")),
    /format/iu
  );
});

test("rejectsTranslationKeyMismatch", async () => {
  const arabic = parseQuranText(await readQuranSource("quran-uthmani.txt"));
  const translation = parseTranslationText(await readQuranSource("id.indonesian.txt"));
  translation.surahs[0].verses[0].n = 2;

  assert.throws(() => validateQuranSources(arabic, translation), /surah 1 ayat 1/u);
});

test("startsAtAlFatihahWithoutPreface", async () => {
  const sourceText = await readQuranSource("quran-uthmani.txt");
  const parsed = parseQuranText(sourceText);
  const report = validateQuranText(parsed);

  assert.match(sourceText, /^1\|1\|/u);
  assert.equal(parsed.surahs[0].id, 1);
  assert.equal(parsed.surahs[0].verses[0].n, 1);
  assert.equal(parsed.surahs.at(-1).id, 114);
  assert.equal(parsed.surahs.at(-1).verses.at(-1).n, 6);
  assert.equal(report.surahCount, 114);
  assert.equal(report.verseCount, 6236);
});

test("parsesTanzilChapterAndJuzMetadata", async () => {
  const metadata = parseTanzilMetadata(await readQuranSource("quran-data.xml"));
  const arabic = parseQuranText(await readQuranSource("quran-uthmani.txt"));

  assert.equal(metadata.chapters.length, 114);
  assert.equal(metadata.juzs.length, 30);
  assert.deepEqual(
    metadata.chapters.map(({ verses_count }) => verses_count),
    arabic.surahs.map(({ verses }) => verses.length)
  );
  assert.deepEqual(metadata.juzs[0].start, { surah: 1, ayah: 1 });
  assert.deepEqual(metadata.juzs[1].start, { surah: 2, ayah: 142 });
  assert.deepEqual(metadata.juzs[2].start, { surah: 2, ayah: 253 });
  assert.deepEqual(metadata.juzs[29].start, { surah: 78, ayah: 1 });
  assert.deepEqual(metadata.juzs[0].verse_mapping, { 1: "1-7", 2: "1-141" });
  assert.deepEqual(metadata.juzs[1].verse_mapping, { 2: "142-252" });
  assert.equal(metadata.chapters[0].name_english, "The Opening");
  assert.equal(metadata.chapters[0].verses_count, 7);
  assert.equal(metadata.chapters[1].revelation_place, "madinah");
  assert.equal(metadata.chapters[0].bismillah_pre, false);
  assert.equal(metadata.chapters[8].bismillah_pre, false);
  assert.equal(metadata.chapters[1].bismillah_pre, true);
  assert.equal(metadata.license, "cc-by");
  assert.equal(metadata.sourceSha256, "8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a");
});

test("rejectsIncompleteOrOutOfOrderTanzilMetadata", async () => {
  const source = await readQuranSource("quran-data.xml");

  assert.throws(
    () => parseTanzilMetadata(source.replace('index="1" ayas="7"', 'index="2" ayas="7"')),
    /urutan surah/iu
  );
  assert.throws(
    () => parseTanzilMetadata(source.replace('<juz index="2"', '<juz index="1"')),
    /urutan juz/iu
  );
  assert.throws(
    () => parseTanzilMetadata(source.replace(
      '<quran type="metadata" version="1.0"',
      '<quran type="metadata" version="2.0"'
    )),
    /versi/u
  );
});

test("buildsStaticQuranAndTafsirFilesWithProvenance", async () => {
  assert.equal(typeof staticDataset.buildQuranDataset, "function");
  const arabic = parseQuranText(await readQuranSource("quran-uthmani.txt"));
  const translation = parseTranslationText(await readQuranSource("id.indonesian.txt"));
  const metadata = parseTanzilMetadata(await readQuranSource("quran-data.xml"));
  const tafsir = ["qurtubi", "tabari", "ibn-kathir"].map((sourceId) => ({
    sourceId,
    volume: 1,
    part: 1,
    sourceFile: `${sourceId}.pdf`,
    sourceSha256: "a".repeat(64),
    pages: [{
      pdfPage: 1,
      text: `${sourceId} page text`,
      method: sourceId === "ibn-kathir" ? "ocr" : "pdf-text",
      ...(sourceId === "ibn-kathir" ? { confidence: 82 } : {}),
      quality: "readable"
    }]
  }));
  const { files, manifest } = staticDataset.buildQuranDataset({
    arabic,
    translation,
    metadata,
    tafsir,
    builtAt: "2026-11-18T00:00:00.000Z"
  });
  const surahOne = JSON.parse(files["surah/1.json"]);
  const tafsirCatalog = JSON.parse(files["tafsir/ibn-kathir/catalog.json"]);
  const arabicSearch = JSON.parse(files["search/ar.json"]);
  const tafsirPart = JSON.parse(files["tafsir/ibn-kathir/v1/part1.json"]);

  assert.equal(surahOne.id, 1);
  assert.equal(surahOne.verses[0].ar, arabic.surahs[0].verses[0].ar);
  assert.equal(surahOne.verses[0].tr, "Dengan menyebut nama Allah Yang Maha Pemurah lagi Maha Penyayang.");
  assert.deepEqual(surahOne.verses[0].fn, []);
  assert.equal(JSON.parse(files["chapters.json"]).length, 114);
  assert.equal(JSON.parse(files["juzs.json"]).length, 30);
  assert.equal(arabicSearch.length, 6236);
  assert.deepEqual(tafsirCatalog.volumes[0].parts[0], {
    part: 1,
    pageCount: 1,
    file: "tafsir/ibn-kathir/v1/part1.json"
  });
  assert.deepEqual(tafsirPart.pages[0], {
    pdfPage: 1,
    text: "ibn-kathir page text",
    method: "ocr",
    confidence: 82,
    quality: "readable"
  });
  assert.equal(tafsirPart.pages[0].ayah, undefined);
  assert.equal(manifest.sources.arabic.sha256, arabic.sourceSha256);
  assert.equal(manifest.sources.translation.sha256, translation.sourceSha256);
  assert.equal(manifest.tafsir.pages.total, 3);
  assert.equal(manifest.tafsir.pages.byMethod.ocr, 1);
  assert.equal(Object.keys(manifest.files).length, Object.keys(files).length - 1);
});

test("keepsAllTafsirPdfsInTheCatalogWithoutGeneratingTextPages", async () => {
  const arabic = parseQuranText(await readQuranSource("quran-uthmani.txt"));
  const translation = parseTranslationText(await readQuranSource("id.indonesian.txt"));
  const metadata = parseTanzilMetadata(await readQuranSource("quran-data.xml"));
  const tafsir = [
    {
      sourceId: "qurtubi",
      volume: 1,
      part: 1,
      sourceFile: "qurtubi.pdf",
      sourceSha256: "a".repeat(64),
      pdfFile: "tafsir/qurtubi/pdfs/v1.pdf",
      pdfPageCount: 1023,
      pdfBytes: 10,
      pages: []
    },
    {
      sourceId: "tabari",
      volume: 1,
      part: 1,
      sourceFile: "tabari.pdf",
      sourceSha256: "b".repeat(64),
      pdfFile: "tafsir/tabari/pdfs/v1.pdf",
      pdfPageCount: 123,
      pdfBytes: 1,
      pages: []
    },
    {
      sourceId: "ibn-kathir",
      volume: 1,
      part: 1,
      sourceFile: "ibn-kathir.pdf",
      sourceSha256: "c".repeat(64),
      pdfFile: "tafsir/ibn-kathir/pdfs/v1-part1.pdf",
      pdfPageCount: 152,
      pdfBytes: 10,
      pages: []
    }
  ];

  const { files, manifest } = staticDataset.buildQuranDataset({
    arabic,
    translation,
    metadata,
    tafsir,
    builtAt: "2026-11-18T00:00:00.000Z"
  });
  const qurtubiCatalog = JSON.parse(files["tafsir/qurtubi/catalog.json"]);
  const tabariCatalog = JSON.parse(files["tafsir/tabari/catalog.json"]);
  const ibnKathirCatalog = JSON.parse(files["tafsir/ibn-kathir/catalog.json"]);

  assert.deepEqual(qurtubiCatalog.volumes[0].parts[0], {
    part: 1,
    pageCount: 1023,
    pdfFile: "tafsir/qurtubi/pdfs/v1.pdf"
  });
  assert.deepEqual(tabariCatalog.volumes[0].parts[0], {
    part: 1,
    pageCount: 123,
    pdfFile: "tafsir/tabari/pdfs/v1.pdf"
  });
  assert.deepEqual(ibnKathirCatalog.volumes[0].parts[0], {
    part: 1,
    pageCount: 152,
    pdfFile: "tafsir/ibn-kathir/pdfs/v1-part1.pdf"
  });
  assert.equal(files["tafsir/qurtubi/v1/part1.json"], undefined);
  assert.equal(files["tafsir/tabari/v1/part1.json"], undefined);
  assert.equal(files["tafsir/ibn-kathir/v1/part1.json"], undefined);
  assert.equal(manifest.tafsir.pages.bySource.qurtubi, 1023);
  assert.equal(manifest.tafsir.pages.bySource.tabari, 123);
  assert.equal(manifest.tafsir.pages.bySource["ibn-kathir"], 152);
  assert.equal(manifest.tafsir.pages.byMethod.pdf, 1298);
  assert.equal(manifest.tafsir.pages.byMethod.ocr, 0);
  assert.deepEqual(manifest.files["tafsir/qurtubi/pdfs/v1.pdf"], {
    sha256: "a".repeat(64),
    bytes: 10
  });
  assert.deepEqual(manifest.files["tafsir/tabari/pdfs/v1.pdf"], {
    sha256: "b".repeat(64),
    bytes: 1
  });
  assert.deepEqual(manifest.files["tafsir/ibn-kathir/pdfs/v1-part1.pdf"], {
    sha256: "c".repeat(64),
    bytes: 10
  });
});

test("preservesPdfAssetsForEveryTafsirSourceAfterPdfJsLoadsTheDocument", async () => {
  const directory = await mkdtemp(join(tmpdir(), "quran-tabari-pdf-"));
  const pdfPath = join(directory, "Tafsir Thabari 1.pdf");
  const pdfBytes = createOnePagePdf();
  try {
    await writeFile(pdfPath, pdfBytes);
    for (const [sourceId, pdfFile] of [
      ["qurtubi", "tafsir/qurtubi/pdfs/v1.pdf"],
      ["tabari", "tafsir/tabari/pdfs/v1.pdf"],
      ["ibn-kathir", "tafsir/ibn-kathir/pdfs/v1-part1.pdf"]
    ]) {
      const part = await inspectPdfOnlyPart({
        sourceId,
        volume: 1,
        part: 1,
        filePath: pdfPath
      });

      assert.equal(part.pdfPageCount, 1);
      assert.equal(part.pdfBytes, pdfBytes.byteLength);
      assert.equal(part.pdfFile, pdfFile);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejectsMalformedDuplicateMissingAndOutOfOrderVerses", () => {
  const malformedLine = "1|one|text";
  assert.throws(() => parseQuranText(malformedLine), /baris 1/u);
  assert.throws(() => parseQuranText("1|1|text|extra"), /baris 1/u);

  const duplicate = validDataset();
  duplicate.surahs[0].verses[1].n = 1;
  assert.throws(() => validateQuranText(duplicate), /berurutan/u);

  const missing = validDataset();
  missing.surahs[0].verses.shift();
  assert.throws(() => validateQuranText(missing), /6236|ayat|ayat pertama/iu);

  const outOfOrder = validDataset();
  [outOfOrder.surahs[0], outOfOrder.surahs[1]] =
    [outOfOrder.surahs[1], outOfOrder.surahs[0]];
  assert.throws(() => validateQuranText(outOfOrder), /surah/u);
});

test("rejectsEmptyOrInvalidArabicText", () => {
  const empty = validDataset();
  empty.surahs[0].verses[0].ar = "";
  assert.throws(() => validateQuranText(empty), /teks Arab/iu);

  const whitespace = validDataset();
  whitespace.surahs[0].verses[0].ar = "   ";
  assert.throws(() => validateQuranText(whitespace), /teks Arab/iu);

  const replacement = validDataset();
  replacement.surahs[0].verses[0].ar = "آية�";
  assert.throws(() => validateQuranText(replacement), /rusak|karakter/u);

  const control = validDataset();
  control.surahs[0].verses[0].ar = "آية\u0001";
  assert.throws(() => validateQuranText(control), /rusak|karakter/u);
});

test("requires114Surahs6236VersesAndCountAnchors", () => {
  const report = validateQuranText(validDataset());

  assert.equal(report.surahCount, 114);
  assert.equal(report.verseCount, 6236);
  assert.equal(report.countsBySurah[1], 7);
  assert.equal(report.countsBySurah[2], 286);
  assert.equal(report.countsBySurah[36], 83);
  assert.equal(report.countsBySurah[67], 30);
  assert.equal(report.countsBySurah[112], 4);
  assert.equal(report.countsBySurah[114], 6);

  const wrongCount = validDataset();
  wrongCount.surahs[35].verses.pop();
  assert.throws(() => validateQuranText(wrongCount), /6236|83/u);
});

test("basmalahSlicesReconstructSourceForAllPrefixVariants", () => {
  const ordinary = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ";
  const diacriticVariant = "بِّسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ";
  const samples = [
    { surah: 1, text: `${ordinary}ٱلْحَمْدُ لِلَّهِ` },
    { surah: 2, text: `${ordinary}الٓمٓ` },
    { surah: 9, text: "بَرَآءَةٌۭ مِّنَ ٱللَّهِ" },
    { surah: 95, text: `${diacriticVariant}وَٱلتِّينِ وَٱلزَّيْتُونِ` },
    { surah: 97, text: `${diacriticVariant}إِنَّآ أَنزَلْنَـٰهُ` }
  ];

  for (const { surah, text } of samples) {
    const result = splitSourceBasmalah(text, surah);
    assert.equal(result.prefix + result.body, text);
    if (surah === 1 || surah === 9) {
      assert.equal(result.prefix, "");
      assert.equal(result.body, text);
    } else {
      assert.equal(result.prefix, surah === 95 || surah === 97 ? diacriticVariant : ordinary);
    }
  }

  assert.throws(() => splitSourceBasmalah("بسم الله", 2), /basmalah|basmalah|awalan/u);
});

test("arabicValidateOnlyDoesNotWriteOutput", async () => {
  const directory = await mkdtemp(join(tmpdir(), "quran-source-"));
  const sourcePath = join(directory, "source.txt");
  const sourceText = validDataset().surahs
    .flatMap((surah) => surah.verses.map((verse) => `${surah.id}|${verse.n}|${verse.ar}`))
    .join("\n");
  const scriptPath = fileURLToPath(new URL("../scripts/build-quran-data.mjs", import.meta.url));

  try {
    await writeFile(sourcePath, sourceText, "utf8");
    const stdout = execFileSync(process.execPath, [
      scriptPath,
      "--arabic",
      sourcePath,
      "--validate-arabic-only"
    ], { encoding: "utf8" });
    const report = JSON.parse(stdout);

    assert.equal(report.surahCount, 114);
    assert.equal(report.verseCount, 6236);
    assert.deepEqual(await readdir(directory), ["source.txt"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("fullBuildHelpListsAllRequiredSources", () => {
  const scriptPath = fileURLToPath(new URL("../scripts/build-quran-data.mjs", import.meta.url));
  const stdout = execFileSync(process.execPath, [scriptPath, "--help"], { encoding: "utf8" });

  for (const option of [
    "--arabic",
    "--translation",
    "--metadata",
    "--qurtubi-root",
    "--tabari-root",
    "--ibn-kathir-root",
    "--output"
  ]) {
    assert.ok(stdout.includes(option), `help output is missing ${option}`);
  }
});

test("refusesExistingOutputBeforeProcessingSources", async () => {
  const directory = await mkdtemp(join(tmpdir(), "quran-output-exists-"));
  const roots = ["qurtubi", "tabari", "ibn-kathir"].map((name) => join(directory, name));
  const output = join(directory, "output");
  const scriptPath = fileURLToPath(new URL("../scripts/build-quran-data.mjs", import.meta.url));

  try {
    for (const root of roots) await mkdir(root);
    await mkdir(output);
    const result = spawnSync(
      process.execPath,
      [
        scriptPath,
        "--arabic", fileURLToPath(new URL("../scripts/quran/sources/quran-uthmani.txt", import.meta.url)),
        "--translation", fileURLToPath(new URL("../scripts/quran/sources/id.indonesian.txt", import.meta.url)),
        "--metadata", fileURLToPath(new URL("../scripts/quran/sources/quran-data.xml", import.meta.url)),
        "--qurtubi-root", roots[0],
        "--tabari-root", roots[1],
        "--ibn-kathir-root", roots[2],
        "--output", output
      ],
      { encoding: "utf8" }
    );

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Output path already exists/u);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
