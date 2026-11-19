import { createRequire } from "node:module";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createLocalPdfDocumentOptions, extractPdfPages } from "./quran/pdfText.js";
import { createLocalOcrWorker, ocrPdfPage } from "./quran/localOcr.js";
import { enumerateTafsirPdfs, selectPilotPages } from "./quran/tafsirPages.js";

const require = createRequire(import.meta.url);
const LOW_CONFIDENCE_THRESHOLD = 50;

function parseArgs(args) {
  if (args.length === 1 && args[0] === "--help") return { help: true };
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    if (!key.startsWith("--") || !args[index + 1] || args[index + 1].startsWith("--")) {
      throw new Error(`Invalid argument near: ${key}`);
    }
    options[key.slice(2)] = args[index + 1];
  }
  if (options.help) return options;
  for (const name of ["qurtubi-root", "tabari-root", "ibn-kathir-root"]) {
    if (!options[name]) throw new Error(`Required argument is missing: --${name}`);
  }
  options.languages = [...new Set((options.languages ?? "ind,ara,ind+ara").split(","))];
  if (options.languages.some((language) => !["ind", "ara", "ind+ara"].includes(language))) {
    throw new Error("Languages must be selected from ind, ara, and ind+ara");
  }
  options.report = resolve(options.report ?? "docs/quran-ocr-pilot.md");
  return options;
}

function hasSelectableText(text) {
  return /[\p{L}\p{N}]/u.test(text);
}

function sampleName(sample) {
  return `${sample.sourceId}-v${sample.volume}-part${sample.part}-pdf${sample.pageNumber}`;
}

function summarizeResults(results, languages) {
  return languages.map((language) => {
    const selected = results.filter((result) => result.language === language);
    const successful = selected.filter((result) => !result.error);
    const confidence = successful.length
      ? successful.reduce((total, result) => total + result.confidence, 0) / successful.length
      : 0;
    return {
      language,
      selected: selected.length,
      readable: successful.filter((result) => result.quality === "readable").length,
      lowConfidence: successful.filter((result) => result.quality === "low-confidence").length,
      blank: successful.filter((result) => result.quality === "blank").length,
      errors: selected.length - successful.length,
      averageConfidence: Number(confidence.toFixed(1))
    };
  });
}

function renderReport({ inputs, inventory, samples, results, summary, imageDirectory, versions }) {
  const noTextCount = inventory.reduce((total, part) => total + part.noTextPages.length, 0);
  const lines = [
    "# Local Tafsir OCR Pilot",
    "",
    `- Generated: ${new Date().toISOString()}`,
    `- OCR engine: Tesseract.js ${versions.tesseract}`,
    `- PDF.js: ${versions.pdfjs}`,
    `- Local Indonesian model package: ${versions.ind}`,
    `- Local Arabic model package: ${versions.ara}`,
    `- Model data version: 4.0.0`,
    `- Rendering scale: 2`,
    `- Low-confidence threshold for this pilot: ${LOW_CONFIDENCE_THRESHOLD}% (provisional until image review)`,
    `- OCR cache: disabled; trained data loaded from local package paths`,
    `- Sample images: ${imageDirectory}`,
    "",
    "## Inputs and coverage",
    "",
    `- Qurthubi root: ${inputs.qurtubiRoot}`,
    `- Thabari root: ${inputs.tabariRoot}`,
    `- Ibnu Katsir root: ${inputs.ibnKathirRoot}`,
    `- PDF parts: ${inventory.length}`,
    `- Pages without selectable letters/numbers: ${noTextCount}`,
    `- Selected pilot pages: ${samples.length}`,
    `- Language runs: ${results.length}`,
    "",
    "| Source | Volume | PDF part | PDF pages | No-text pages |",
    "| --- | ---: | ---: | ---: | ---: |"
  ];

  for (const part of inventory) {
    lines.push(
      `| ${part.sourceId} | ${part.volume} | ${part.part} | ${part.pageCount} | ${part.noTextPages.length} |`
    );
  }
  lines.push("", "## OCR results", "", "| Language | Selected | Readable | Low confidence | Blank | Errors | Average confidence |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const result of summary) {
    lines.push(
      `| ${result.language} | ${result.selected} | ${result.readable} | ${result.lowConfidence} | ${result.blank} | ${result.errors} | ${result.averageConfidence}% |`
    );
  }

  lines.push("", "## Per-page results", "", "| Source page | Language | Quality | Confidence | Image | Text preview / error |", "| --- | --- | --- | ---: | --- | --- |");
  for (const result of results) {
    const sourcePage = `${result.sourceId} v${result.volume}, part ${result.part}, PDF p. ${result.pageNumber}`;
    const image = result.imagePath ? result.imagePath : "—";
    const preview = (result.error ?? result.text ?? "").replace(/\s+/gu, " ").replace(/\|/gu, "\\|").slice(0, 180);
    lines.push(
      `| ${sourcePage} | ${result.language} | ${result.quality ?? "error"} | ${result.confidence ?? "—"} | ${image} | ${preview || "—"} |`
    );
  }

  lines.push(
    "",
    "## Review gate",
    "",
    "This pilot measures OCR output but does not approve full-corpus processing. Compare the saved local page images with the Arabic/Indonesian OCR text. Record whether the text is readable for study use and set the confidence threshold from that review. Do not start full OCR if the representative pages are not sufficiently readable.",
    ""
  );
  return lines.join("\n");
}

async function packageVersion(packageName) {
  let directory = dirname(require.resolve(packageName));
  while (true) {
    try {
      const metadata = JSON.parse(await readFile(join(directory, "package.json"), "utf8"));
      if (metadata.name === packageName) return metadata.version;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const parent = dirname(directory);
    if (parent === directory) throw new Error(`Could not locate package metadata for ${packageName}`);
    directory = parent;
  }
}

async function scanInventory(parts) {
  const inventory = [];
  for (const part of parts) {
    console.log(`Scanning selectable text: ${part.filePath}`);
    const pages = await extractPdfPages(part.filePath);
    if (pages.length === 0) throw new Error(`PDF contains no pages: ${part.filePath}`);
    inventory.push({
      ...part,
      pageCount: pages.length,
      noTextPages: pages.filter(({ text }) => !hasSelectableText(text)).map(({ pageNumber }) => pageNumber)
    });
  }
  return inventory;
}

async function runLanguage(language, samples, imageDirectory, imagesWritten) {
  const results = [];
  const worker = await createLocalOcrWorker(language, {
    logger: ({ status, progress }) => {
      if (status && progress === undefined) console.log(`${language}: ${status}`);
    }
  });
  try {
    const groups = new Map();
    for (const sample of samples) {
      const group = groups.get(sample.filePath) ?? [];
      group.push(sample);
      groups.set(sample.filePath, group);
    }

    for (const [filePath, fileSamples] of groups) {
      const loadingTask = getDocument(
        createLocalPdfDocumentOptions(new Uint8Array(await readFile(filePath)))
      );
      try {
        const document = await loadingTask.promise;
        for (const sample of fileSamples) {
          let page;
          try {
            page = await document.getPage(sample.pageNumber);
            const imagePath = join(imageDirectory, `${sampleName(sample)}.png`);
            const saveImage = !imagesWritten.has(sampleName(sample));
            const output = await ocrPdfPage({
              page,
              language,
              lowConfidenceThreshold: LOW_CONFIDENCE_THRESHOLD,
              recognize: (image) => worker.recognize(image),
              onRenderedImage: saveImage
                ? (image) => writeFile(imagePath, image)
                : undefined
            });
            if (saveImage) imagesWritten.add(sampleName(sample));
            results.push({ ...sample, ...output, language, imagePath });
          } catch (error) {
            results.push({ ...sample, language, error: error.message });
          } finally {
            page?.cleanup();
          }
        }
      } finally {
        await loadingTask.destroy();
      }
    }
  } finally {
    await worker.terminate();
  }
  return results;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node scripts/ocr-quran-pilot.mjs --qurtubi-root PATH --tabari-root PATH --ibn-kathir-root PATH [--languages ind,ara,ind+ara] [--report PATH]");
    return;
  }

  const inputs = {
    qurtubiRoot: resolve(options["qurtubi-root"]),
    tabariRoot: resolve(options["tabari-root"]),
    ibnKathirRoot: resolve(options["ibn-kathir-root"])
  };
  const parts = await enumerateTafsirPdfs(inputs);
  const inventory = await scanInventory(parts);
  const samples = selectPilotPages(inventory);
  const imageDirectory = await mkdtemp(join(tmpdir(), "quran-ocr-pilot-images-"));

  const imagesWritten = new Set();
  const results = [];
  for (const language of [...new Set(options.languages)]) {
    try {
      results.push(...await runLanguage(language, samples, imageDirectory, imagesWritten));
    } catch (error) {
      console.error(`${language} OCR initialization failed: ${error.message}`);
      for (const sample of samples) results.push({ ...sample, language, error: error.message });
    }
  }

  const versions = {
    tesseract: await packageVersion("tesseract.js"),
    pdfjs: JSON.parse(await readFile(resolve("node_modules/pdfjs-dist/package.json"), "utf8")).version,
    ind: await packageVersion("@tesseract.js-data/ind"),
    ara: await packageVersion("@tesseract.js-data/ara")
  };
  const summary = summarizeResults(results, options.languages);
  await mkdir(dirname(options.report), { recursive: true });
  await writeFile(options.report, renderReport({
    inputs,
    inventory,
    samples,
    results,
    summary,
    imageDirectory,
    versions
  }), "utf8");

  console.log(`Pilot report: ${options.report}`);
  console.log(`Sample images: ${imageDirectory}`);
  if (results.some((result) => result.error)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
