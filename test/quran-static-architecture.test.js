import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import test from "node:test";

const projectFile = (path) => new URL(`../${path}`, import.meta.url);

async function assertDirectoryHasNoFiles(path) {
  let entries;
  try {
    entries = await readdir(projectFile(path), { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    const childPath = `${path}/${entry.name}`;
    if (entry.isDirectory()) {
      await assertDirectoryHasNoFiles(childPath);
    } else {
      assert.fail(`${childPath} should be retired`);
    }
  }
}

test("quranHasNoAudioSurface", async () => {
  const activeFiles = [
    "src/quran/main.js",
    "src/quran/reader.js",
    "src/quran/storage.js",
    "src/quran/quran.css"
  ];
  const activeSource = (await Promise.all(
    activeFiles.map((path) => readFile(projectFile(path), "utf8"))
  )).join("\n");
  const i18n = await readFile(projectFile("src/i18n.js"), "utf8");

  assert.doesNotMatch(activeSource, /createQuranAudioPlayer|playAyah|reciterId|autoScroll|audioState|activeAudio/u);
  assert.doesNotMatch(i18n, /quran\.audio\.|quran\.settings\.speed|quran\.settings\.repeat/u);
  assert.doesNotMatch(activeSource, /quran-mini-player|quran-ayah-audio-button|quran-reader-(?:speed|repeat|reciter)/u);
  await assert.rejects(access(projectFile("src/quran/audio.js")), { code: "ENOENT" });
});

test("quranPageRoutesRemainStatic", async () => {
  const config = JSON.parse(await readFile(projectFile("vercel.json"), "utf8"));
  const rewrites = config.rewrites ?? [];

  assert.ok(rewrites.some(({ source, destination }) =>
    source === "/quran" && destination === "/index.html"
  ));
  assert.ok(rewrites.some(({ source, destination }) =>
    source === "/quran/:path*" && destination === "/index.html"
  ));
  assert.doesNotMatch(JSON.stringify(rewrites), /\/api\/quran/u);
});

test("quranUsesOnlyStaticDataWithoutLegacyProviderRoutesOrCredentials", async () => {
  const legacyPaths = [
    "src/quran/api.js",
    "test/quran-api-client.test.js",
    "test/quran-provider.test.js",
    "test/quran-handlers.test.js",
    "docs/quran-api-setup.md"
  ];
  const legacyDirectories = ["api/quran", "server/quran"];
  const [main, data, routes, packageJson] = await Promise.all([
    readFile(projectFile("src/quran/main.js"), "utf8"),
    readFile(projectFile("src/quran/data.js"), "utf8"),
    readFile(projectFile("vercel.json"), "utf8"),
    readFile(projectFile("package.json"), "utf8")
  ]);
  const activeQuran = `${main}\n${data}`;

  assert.match(main, /createQuranDataClient/u);
  assert.match(data, /\/data\/quran\/v1/u);
  assert.doesNotMatch(activeQuran, /\/api\/quran|QURAN_API_|Quran\.Foundation/u);
  assert.doesNotMatch(routes, /\/api\/quran/u);
  assert.doesNotMatch(packageJson, /QURAN_API_/u);
  for (const path of legacyDirectories) {
    await assertDirectoryHasNoFiles(path);
  }
  for (const path of legacyPaths) {
    await assert.rejects(access(projectFile(path)), { code: "ENOENT" }, `${path} should be retired`);
  }
});
