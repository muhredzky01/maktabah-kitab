import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDirectory = fileURLToPath(new URL("../", import.meta.url));
const sourceDirectory = path.join(projectDirectory, "node_modules", "pdfjs-dist", "wasm");
const targetDirectory = path.join(projectDirectory, "public", "pdfjs", "wasm");
const assets = [
  "jbig2.wasm",
  "jbig2_nowasm_fallback.js",
  "openjpeg.wasm",
  "openjpeg_nowasm_fallback.js",
  "qcms_bg.wasm",
  "LICENSE_JBIG2",
  "LICENSE_OPENJPEG",
  "LICENSE_PDFJS_JBIG2",
  "LICENSE_PDFJS_OPENJPEG",
  "LICENSE_PDFJS_QCMS",
  "LICENSE_QCMS"
];

await mkdir(targetDirectory, { recursive: true });
await Promise.all(assets.map((asset) =>
  copyFile(path.join(sourceDirectory, asset), path.join(targetDirectory, asset))
));
