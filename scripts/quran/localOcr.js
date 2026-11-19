import { createCanvas } from "@napi-rs/canvas";
import { createRequire } from "node:module";
import { copyFile, mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ALLOWED_LANGUAGES = new Set(["ind", "ara", "ind+ara"]);
const DEFAULT_LOW_CONFIDENCE_THRESHOLD = 50;
const require = createRequire(import.meta.url);
const { createWorker } = require("tesseract.js");
const languageModels = {
  ind: require("@tesseract.js-data/ind"),
  ara: require("@tesseract.js-data/ara")
};

async function localModelPath(language) {
  const modelPath = resolve(languageModels[language].langPath);
  const modelFile = join(modelPath, `${language}.traineddata.gz`);
  await stat(modelFile);
  return modelPath;
}

export async function createLocalOcrWorker(language, { logger } = {}) {
  if (!ALLOWED_LANGUAGES.has(language)) {
    throw new Error(`Unsupported OCR language: ${language}`);
  }

  let temporaryModelPath;
  let langPath;
  if (language === "ind+ara") {
    temporaryModelPath = await mkdtemp(join(tmpdir(), "quran-ocr-models-"));
    try {
      for (const modelLanguage of ["ind", "ara"]) {
        const source = join(await localModelPath(modelLanguage), `${modelLanguage}.traineddata.gz`);
        await copyFile(source, join(temporaryModelPath, `${modelLanguage}.traineddata.gz`));
      }
    } catch (error) {
      await rm(temporaryModelPath, { recursive: true, force: true });
      throw error;
    }
    langPath = temporaryModelPath;
  } else {
    langPath = await localModelPath(language);
  }

  let worker;
  try {
    worker = await createWorker(language, 1, {
      langPath,
      gzip: true,
      cacheMethod: "none",
      ...(logger ? { logger } : {})
    });
  } catch (error) {
    if (temporaryModelPath) await rm(temporaryModelPath, { recursive: true, force: true });
    throw new Error(`Could not initialize local ${language} OCR model: ${error.message}`, { cause: error });
  }

  let terminated = false;
  return {
    async recognize(image) {
      const { data } = await worker.recognize(image);
      return { text: data.text, confidence: data.confidence };
    },
    async terminate() {
      if (terminated) return;
      terminated = true;
      try {
        await worker.terminate();
      } finally {
        if (temporaryModelPath) await rm(temporaryModelPath, { recursive: true, force: true });
      }
    }
  };
}

export async function ocrPdfPage({
  page,
  language,
  recognize,
  lowConfidenceThreshold = DEFAULT_LOW_CONFIDENCE_THRESHOLD,
  onRenderedImage
}) {
  if (!page || typeof page.getViewport !== "function" || typeof page.render !== "function") {
    throw new TypeError("OCR requires a PDF.js page");
  }
  if (!ALLOWED_LANGUAGES.has(language)) {
    throw new Error(`Unsupported OCR language: ${language}`);
  }
  if (typeof recognize !== "function") {
    throw new TypeError("OCR requires a recognizer function");
  }
  if (!Number.isFinite(lowConfidenceThreshold) || lowConfidenceThreshold < 0 || lowConfidenceThreshold > 100) {
    throw new RangeError("Low-confidence threshold must be between 0 and 100");
  }

  const viewport = page.getViewport({ scale: 2 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  await page.render({ canvasContext: context, viewport }).promise;
  const image = canvas.toBuffer("image/png");
  if (onRenderedImage) await onRenderedImage(image);

  const result = await recognize(image, language);
  if (!result || typeof result.text !== "string" || !Number.isFinite(result.confidence)) {
    throw new TypeError("OCR recognizer must return text and a numeric confidence");
  }

  const text = result.text.trim();
  const quality = text.length === 0
    ? "blank"
    : result.confidence < lowConfidenceThreshold
      ? "low-confidence"
      : "readable";

  return {
    text,
    confidence: result.confidence,
    method: "ocr",
    quality
  };
}
