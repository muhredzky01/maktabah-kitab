import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../", import.meta.url));
const sourcePath = join(root, "public/brand/icon-source.jpeg");
const outputDir = join(root, "public/icons");
const green = "#0F6B2F";
const gold = "#D9A520";
const lightGold = "#F5D56B";
const sourceSize = 1254;
const iconPath = [
  "M627 3",
  "C695 51 755 63 843 69 L1007 79",
  "C1140 90 1215 151 1215 277 L1215 1056",
  "C1169 1170 1117 1205 1013 1213",
  "C932 1226 797 1238 627 1250",
  "C457 1238 322 1226 195 1213",
  "C137 1205 85 1170 85 1056 L39 277",
  "C39 151 114 90 247 79 L411 69",
  "C499 63 559 51 627 3 Z"
].join(" ");

const faviconArtwork = Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <path d="M32 2C40 8 46 8 53 10c6 2 9 7 9 14v25c0 8-5 12-13 12H15C7 61 2 57 2 49V24c0-7 3-12 9-14 7-2 13-2 21-8Z"
      fill="${green}" stroke="${gold}" stroke-width="2"/>
    <path d="M19 21h7l2 19H17l2-19Zm-1 0c0-4 2-7 4.5-9 2.5 2 4.5 5 4.5 9"
      fill="${gold}" stroke="${lightGold}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M22.5 25c-3 4-1 6 0 8 2-2 3-5 0-8Z" fill="#FFD84D"/>
    <path d="M10 40c7-3 13-2 22 3 9-5 15-6 22-3v13c-8-3-14-2-22 3-8-5-14-6-22-3V40Z"
      fill="#FFF1B8" stroke="${gold}" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M32 43v13M14 44c4-1 8 0 12 2m14-2c4-2 8-3 12-2"
      fill="none" stroke="${green}" stroke-width="1.4" stroke-linecap="round"/>
  </svg>
`);

function iconMask(size) {
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${sourceSize} ${sourceSize}">
      <path d="${iconPath}" fill="#fff" transform="translate(44 44) scale(.93)"/>
    </svg>
  `);
}

function makeIco(png) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header[6] = 32;
  header[7] = 32;
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(header.length, 18);
  return Buffer.concat([header, png]);
}

await mkdir(outputDir, { recursive: true });

const source = await readFile(sourcePath);
const metadata = await sharp(source).metadata();
if (!metadata.width || !metadata.height) throw new Error("Icon source has no readable dimensions.");

const side = Math.min(metadata.width, metadata.height);
const left = Math.floor((metadata.width - side) / 2);
const top = Math.floor((metadata.height - side) / 2);
const clippedPixels = await sharp(source)
  .extract({ left, top, width: side, height: side })
  .resize(sourceSize, sourceSize, { fit: "fill" })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const maskedPixels = await sharp(clippedPixels.data, { raw: clippedPixels.info })
  .composite([{ input: iconMask(sourceSize), blend: "dest-in" }])
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const pixelCount = maskedPixels.info.width * maskedPixels.info.height;
const visited = new Uint8Array(pixelCount);
const queue = new Uint32Array(pixelCount);
let queueStart = 0;
let queueEnd = 0;
const enqueueBackground = (pixel) => {
  if (visited[pixel]) return;
  const index = pixel * 4;
  if (maskedPixels.data[index + 3] === 0) return;
  const red = maskedPixels.data[index];
  const greenChannel = maskedPixels.data[index + 1];
  const blue = maskedPixels.data[index + 2];
  if (
    red <= 220 ||
    greenChannel <= 220 ||
    blue <= 220 ||
    Math.max(red, greenChannel, blue) - Math.min(red, greenChannel, blue) >= 18
  ) return;
  visited[pixel] = 1;
  maskedPixels.data[index + 3] = 0;
  queue[queueEnd++] = pixel;
};

for (let pixel = 0; pixel < pixelCount; pixel++) {
  if (maskedPixels.data[pixel * 4 + 3] !== 0) continue;
  const x = pixel % sourceSize;
  const y = Math.floor(pixel / sourceSize);
  if (x > 0) enqueueBackground(pixel - 1);
  if (x < sourceSize - 1) enqueueBackground(pixel + 1);
  if (y > 0) enqueueBackground(pixel - sourceSize);
  if (y < sourceSize - 1) enqueueBackground(pixel + sourceSize);
}

while (queueStart < queueEnd) {
  const pixel = queue[queueStart++];
  const x = pixel % sourceSize;
  const y = Math.floor(pixel / sourceSize);
  if (x > 0) enqueueBackground(pixel - 1);
  if (x < sourceSize - 1) enqueueBackground(pixel + 1);
  if (y > 0) enqueueBackground(pixel - sourceSize);
  if (y < sourceSize - 1) enqueueBackground(pixel + sourceSize);
}

const clippedIcon = await sharp(maskedPixels.data, { raw: maskedPixels.info })
  .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
  .toBuffer();

for (const size of [512, 192]) {
  await sharp(clippedIcon)
    .resize(size, size, { fit: "fill", kernel: "lanczos3" })
    .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
    .toFile(join(outputDir, `icon-${size}.png`));
}

const appleTouchIcon = await sharp(clippedIcon)
  .resize(180, 180, { fit: "fill", kernel: "lanczos3" })
  .flatten({ background: green })
  .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
  .toBuffer();
await writeFile(join(outputDir, "apple-touch-icon.png"), appleTouchIcon);

for (const size of [512, 192]) {
  const safeSize = Math.round(size * 0.8);
  const content = await sharp(clippedIcon)
    .resize(safeSize, safeSize, { fit: "fill", kernel: "lanczos3" })
    .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
    .toBuffer();
  const background = await sharp({
    create: {
      width: size,
      height: size,
      channels: 3,
      background: green
    }
  })
    .composite([{ input: content, left: Math.floor((size - safeSize) / 2), top: Math.floor((size - safeSize) / 2) }])
    .flatten({ background: green })
    .removeAlpha()
    .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
    .toBuffer();
  await writeFile(join(outputDir, `maskable-${size}.png`), background);
}

const smallIcon = async (size) => sharp(faviconArtwork)
  .resize(size, size, { fit: "fill", kernel: "lanczos3" })
  .png({ compressionLevel: 9, palette: true, quality: 100, effort: 10 })
  .toBuffer();

const favicon32 = await smallIcon(32);
await writeFile(join(root, "public/favicon-32.png"), favicon32);
await writeFile(join(root, "public/favicon-16.png"), await smallIcon(16));
await writeFile(join(root, "public/favicon.ico"), makeIco(favicon32));

console.log(`Generated Maktabah icons from ${sourcePath}.`);
