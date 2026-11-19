import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ocrPdfPage } from "../scripts/quran/localOcr.js";
import * as pdfText from "../scripts/quran/pdfText.js";
import * as tafsirPages from "../scripts/quran/tafsirPages.js";

const { createLocalPdfDocumentOptions, hasUsablePdfText } = pdfText;
const {
  buildTafsirPart,
  createTafsirBuildPlan,
  enumerateTafsirPdfs,
  selectPilotPages,
  validateTafsirInventory
} = tafsirPages;

test("selectsRepresentativePagesFromEverySource", () => {
  const inventory = [
    {
      sourceId: "qurtubi",
      volume: 5,
      part: 1,
      filePath: "qurtubi.pdf",
      pageCount: 20,
      noTextPages: [3, 5, 7]
    },
    {
      sourceId: "tabari",
      volume: 2,
      part: 1,
      filePath: "tabari.pdf",
      pageCount: 9,
      noTextPages: [4]
    },
    {
      sourceId: "ibn-kathir",
      volume: 1,
      part: 1,
      filePath: "ibn-1a.pdf",
      pageCount: 6,
      noTextPages: []
    },
    {
      sourceId: "ibn-kathir",
      volume: 1,
      part: 2,
      filePath: "ibn-1b.pdf",
      pageCount: 9,
      noTextPages: []
    }
  ];

  assert.deepEqual(
    selectPilotPages(inventory).map(({ sourceId, volume, part, pageNumber }) => [
      sourceId,
      volume,
      part,
      pageNumber
    ]),
    [
      ["ibn-kathir", 1, 1, 3],
      ["ibn-kathir", 1, 2, 5],
      ["qurtubi", 5, 1, 3],
      ["qurtubi", 5, 1, 5],
      ["qurtubi", 5, 1, 7],
      ["tabari", 2, 1, 4]
    ]
  );
});

test("enumeratesTafsirPdfsWithExplicitVolumeAndPart", async () => {
  const root = await mkdtemp(join(tmpdir(), "quran-tafsir-inventory-"));
  const qurtubiRoot = join(root, "qurtubi");
  const tabariRoot = join(root, "tabari");
  const ibnKathirRoot = join(root, "ibn-kathir");

  try {
    await mkdir(qurtubiRoot);
    await mkdir(tabariRoot);
    await mkdir(ibnKathirRoot);
    await writeFile(join(qurtubiRoot, "Tafsir Qurthubi 01.pdf"), "");
    await writeFile(join(tabariRoot, "Tafsir  Thabari 1.pdf"), "");
    await writeFile(join(ibnKathirRoot, "Tafsir Ibnu Katsir 2.1.pdf"), "");

    const parts = await enumerateTafsirPdfs({ qurtubiRoot, tabariRoot, ibnKathirRoot });
    assert.deepEqual(parts.map(({ sourceId, volume, part }) => ({ sourceId, volume, part })), [
      { sourceId: "ibn-kathir", volume: 2, part: 1 },
      { sourceId: "qurtubi", volume: 1, part: 1 },
      { sourceId: "tabari", volume: 1, part: 1 }
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("rejectsAmbiguousTafsirPdfNames", async () => {
  const root = await mkdtemp(join(tmpdir(), "quran-tafsir-ambiguous-"));
  const qurtubiRoot = join(root, "qurtubi");
  const tabariRoot = join(root, "tabari");
  const ibnKathirRoot = join(root, "ibn-kathir");

  try {
    await mkdir(qurtubiRoot);
    await mkdir(tabariRoot);
    await mkdir(ibnKathirRoot);
    await writeFile(join(qurtubiRoot, "Tafsir Qurthubi 01.pdf"), "");
    await writeFile(join(tabariRoot, "Tafsir Thabari 1.pdf"), "");
    const ambiguousPath = join(ibnKathirRoot, "Tafsir Ibnu Katsir.pdf");
    await writeFile(ambiguousPath, "");

    await assert.rejects(
      enumerateTafsirPdfs({ qurtubiRoot, tabariRoot, ibnKathirRoot }),
      (error) => error.message.includes(ambiguousPath)
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("acceptsAvailableTafsirPdfsAndRejectsAmbiguousInventory", () => {
  assert.equal(typeof validateTafsirInventory, "function");
  const ibnParts = [4, 4, 4, 4, 4, 5, 5, 6];
  const inventory = [
    ...Array.from({ length: 20 }, (_, index) => ({
      sourceId: "qurtubi", volume: index + 1, part: 1
    })),
    ...Array.from({ length: 26 }, (_, index) => ({
      sourceId: "tabari", volume: index + 1, part: 1
    })),
    ...ibnParts.flatMap((count, index) =>
      Array.from({ length: count }, (_, partIndex) => ({
        sourceId: "ibn-kathir", volume: index + 1, part: partIndex + 1
      }))
    )
  ];

  assert.equal(validateTafsirInventory(inventory), 82);
  assert.equal(validateTafsirInventory(inventory.slice(0, -1)), 81);
  assert.throws(
    () => validateTafsirInventory([...inventory.slice(0, -1), inventory[0]]),
    /incomplete or invalid/u
  );
});

test("keepsAllProvidedTafsirPdfsOutOfTheOcrProcessingPlan", () => {
  const inventory = [
    { sourceId: "qurtubi", volume: 1, part: 1 },
    { sourceId: "tabari", volume: 1, part: 1 },
    { sourceId: "ibn-kathir", volume: 1, part: 1 }
  ];

  const plan = createTafsirBuildPlan(inventory);

  assert.deepEqual(plan.ocrParts, []);
  assert.deepEqual(plan.pdfOnlyParts.map(({ sourceId }) => sourceId), [
    "qurtubi",
    "tabari",
    "ibn-kathir"
  ]);
});

test("marksBlankOrLowConfidenceOcr", async () => {
  const page = {
    getViewport: () => ({ width: 16, height: 16 }),
    render: () => ({ promise: Promise.resolve() })
  };
  const blank = await ocrPdfPage({
    page,
    language: "ara",
    recognize: async () => ({ text: "  ", confidence: 96 })
  });
  const uncertain = await ocrPdfPage({
    page,
    language: "ind",
    recognize: async () => ({ text: "teks hasil OCR", confidence: 24 })
  });

  assert.deepEqual(blank, {
    text: "",
    confidence: 96,
    method: "ocr",
    quality: "blank"
  });
  assert.deepEqual(uncertain, {
    text: "teks hasil OCR",
    confidence: 24,
    method: "ocr",
    quality: "low-confidence"
  });
});

test("configuresPdfJsWithLocalWasmDecoders", () => {
  const data = new Uint8Array([1, 2, 3]);
  const options = createLocalPdfDocumentOptions(data);

  assert.equal(options.data, data);
  assert.equal(options.useWorkerFetch, false);
  assert.ok(options.wasmUrl.endsWith("/"));
  assert.equal(statSync(options.wasmUrl).isDirectory(), true);
});

test("rejectsCorruptedSelectableTextAsUsable", () => {
  assert.equal(typeof hasUsablePdfText, "function");
  const corrupted = [
    "kamu pernah melintas pada sebuah lembah yang binasa dan tandus,",
    "kemudianberguneangdantiba-tibamdyadikyau",
    "bermaksudmenyembahAllahuntuktujuanmendapatkankemuliaan"
  ].join("\n");
  const readable = [
    "Firman Allah SWT:",
    "Dan Allah mengirimkan angin, lalu angin itu menggerakkan awan.",
    "وَاللَّهُ الَّذِي أَرْسَلَ الرِّيَاحَ"
  ].join("\n");

  assert.equal(hasUsablePdfText(corrupted), false);
  assert.equal(hasUsablePdfText(readable), true);
  assert.equal(hasUsablePdfText("   "), false);
});

test("preservesEveryPageAndItsProvenance", async () => {
  assert.equal(typeof buildTafsirPart, "function");
  const result = await buildTafsirPart(
    {
      sourceId: "qurtubi",
      volume: 14,
      part: 1,
      pageCount: 3,
      sourceFile: "Tafsir Qurthubi 14.pdf",
      sourceSha256: "b".repeat(64)
    },
    {
      extractTextPage: async () => [
        { pageNumber: 1, text: "Teks PDF yang terbaca." },
        { pageNumber: 2, text: "bermaksudmenyembahAllahuntuktujuanmendapatkankemuliaan" },
        { pageNumber: 3, text: "" }
      ],
      ocrPage: async (_part, pageNumber) => pageNumber === 2
        ? { text: "Teks OCR yang terbaca.", confidence: 74, method: "ocr", quality: "readable" }
        : { text: "", confidence: 0, method: "ocr", quality: "blank" }
    }
  );

  assert.deepEqual(result, {
    sourceId: "qurtubi",
    volume: 14,
    part: 1,
    sourceFile: "Tafsir Qurthubi 14.pdf",
    sourceSha256: "b".repeat(64),
    pages: [
      { pdfPage: 1, text: "Teks PDF yang terbaca.", method: "pdf-text", quality: "readable" },
      { pdfPage: 2, text: "Teks OCR yang terbaca.", method: "ocr", confidence: 74, quality: "readable" },
      { pdfPage: 3, text: "", method: "unavailable", confidence: 0, quality: "unavailable" }
    ]
  });
  assert.equal(result.pages.some((page) => "ayah" in page || "surah" in page), false);
});

test("rejectsIncompleteOrDuplicatePdfPageNumbers", async () => {
  assert.equal(typeof buildTafsirPart, "function");
  const buildWithPages = (pages) => buildTafsirPart(
    { sourceId: "tabari", volume: 14, part: 1, pageCount: 3 },
    {
      extractTextPage: async () => pages,
      ocrPage: async () => ({ text: "", confidence: 0, method: "ocr", quality: "blank" })
    }
  );

  await assert.rejects(
    buildWithPages([{ pageNumber: 1, text: "Halaman 1." }, { pageNumber: 3, text: "Halaman 3." }]),
    /page inventory is incomplete or invalid/u
  );
  await assert.rejects(
    buildWithPages([
      { pageNumber: 1, text: "Halaman 1." },
      { pageNumber: 2, text: "Halaman 2." },
      { pageNumber: 2, text: "Duplikat." }
    ]),
    /page inventory is incomplete or invalid/u
  );
});
