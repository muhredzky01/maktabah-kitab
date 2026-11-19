import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = path.join(root, "src", "mektubatKirkManaData.js");
const sourceRoot = path.resolve(
  process.env.MEKTUBAT_KIRK_MANA_SOURCE_DIR || path.join(root, "..", "mektubat kırk mana")
);
const volumeDefinitions = [
  { id: "cilt-1", title: "Mektubat Kırk Mana — Cilt 1", sourceFolder: "mektubat cild 1" },
  { id: "cilt-2", title: "Mektubat Kırk Mana — Cilt 2", sourceFolder: "mektubat cild 2" },
  { id: "cilt-3", title: "Mektubat Kırk Mana — Cilt 3", sourceFolder: "mektubat cild 3" }
];
const collator = new Intl.Collator("tr", { numeric: true, sensitivity: "base" });

function comparePdfNames(left, right) {
  const leftNumber = /^\d+$/.test(path.parse(left).name);
  const rightNumber = /^\d+$/.test(path.parse(right).name);
  if (leftNumber !== rightNumber) return leftNumber ? -1 : 1;
  return collator.compare(left, right);
}

export async function buildMektubatManifest(source = sourceRoot) {
  const volumes = [];

  for (const definition of volumeDefinitions) {
    const folder = path.join(source, definition.sourceFolder);
    const names = (await readdir(folder))
      .filter((name) => name.toLowerCase().endsWith(".pdf"))
      .sort(comparePdfNames);
    if (names.length === 0) {
      throw new Error(`Tidak ada berkas PDF di ${definition.sourceFolder}.`);
    }

    const files = [];
    for (const [index, name] of names.entries()) {
      const sourcePath = path.join(folder, name);
      const [fileStat, contents] = await Promise.all([stat(sourcePath), readFile(sourcePath)]);
      if (!fileStat.isFile() || fileStat.size === 0) {
        throw new Error(`Berkas PDF tidak valid: ${sourcePath}`);
      }

      files.push({
        name,
        key: `mektubat-kirk-mana/${definition.id}/${String(index + 1).padStart(4, "0")}.pdf`,
        size: fileStat.size,
        md5: createHash("md5").update(contents).digest("hex")
      });
    }

    volumes.push({ ...definition, files });
  }

  return volumes;
}

export async function writeMektubatManifest(volumes) {
  const source = `export const mektubatKirkManaVolumes = ${JSON.stringify(volumes, null, 2)};\n`;
  await writeFile(outputPath, source, "utf8");
  return outputPath;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const volumes = await buildMektubatManifest();
  const total = volumes.reduce((sum, volume) => sum + volume.files.length, 0);
  await writeMektubatManifest(volumes);
  console.log(`Manifest Mektubat Kırk Mana dibuat: ${total} PDF.`);
}
