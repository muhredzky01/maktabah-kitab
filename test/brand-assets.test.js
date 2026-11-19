import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

const readPng = async (path, expectedSize) => {
  const png = await readFile(new URL(path, import.meta.url));

  assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(png.readUInt32BE(16), expectedSize);
  assert.equal(png.readUInt32BE(20), expectedSize);
  return png;
};

test("Maktabah icon exports include the requested PNG sizes and transparency", async () => {
  const icon512 = await readPng("../public/icons/icon-512.png", 512);
  await readPng("../public/icons/icon-192.png", 192);
  const appleIcon = await readPng("../public/icons/apple-touch-icon.png", 180);
  const maskable512 = await readPng("../public/icons/maskable-512.png", 512);
  const maskable192 = await readPng("../public/icons/maskable-192.png", 192);
  await readPng("../public/favicon-32.png", 32);
  await readPng("../public/favicon-16.png", 16);

  assert.ok([3, 6].includes(icon512[25]), "standard app icon must retain transparency");
  assert.ok([2, 3].includes(appleIcon[25]), "Apple touch icon must be opaque");
  assert.ok([2, 3].includes(maskable512[25]), "maskable icon must have a solid background");
  assert.ok([2, 3].includes(maskable192[25]), "maskable icon must have a solid background");
  const iconPixels = await sharp(icon512).raw().toBuffer({ resolveWithObject: true });
  assert.equal(iconPixels.data[3], 0, "standard app icon corners must be transparent");
  const maskablePixels = await sharp(maskable512).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([...maskablePixels.data.subarray(0, 3)], [15, 107, 47]);

  const ico = await readFile(new URL("../public/favicon.ico", import.meta.url));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 1);
  assert.equal(ico[6], 32);
  assert.equal(ico[7], 32);
});

test("Maktabah manifest declares standalone app icons and the brand green", async () => {
  const manifest = JSON.parse(
    await readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8")
  );

  assert.equal(manifest.name, "Maktabah Kitab");
  assert.equal(manifest.short_name, "Maktabah");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.background_color, "#0F6B2F");
  assert.equal(manifest.theme_color, "#0F6B2F");
  assert.deepEqual(
    manifest.icons.map(({ sizes, purpose }) => [sizes, purpose]),
    [
      ["192x192", "any"],
      ["512x512", "any"],
      ["192x192", "maskable"],
      ["512x512", "maskable"]
    ]
  );
});

test("Maktabah page shells share the new icons and show the accessible loading screen", async () => {
  const shellPaths = ["../index.html", "../dersler.html", "../public/mutaalaa.html"];
  for (const path of shellPaths) {
    const html = await readFile(new URL(path, import.meta.url), "utf8");

    assert.match(html, /rel="icon"[^>]+href="\/favicon-32\.png"/u, path);
    assert.match(html, /rel="apple-touch-icon"[^>]+href="\/icons\/apple-touch-icon\.png"/u, path);
    assert.match(html, /name="theme-color" content="#0F6B2F"/u, path);
    assert.match(html, /id="maktabah-splash"[^>]+role="status"[^>]+aria-live="polite"/u, path);
    assert.match(html, /aria-label="Memuat Maktabah"/u, path);
    assert.match(html, /dir="rtl" lang="ar">المكتبية/u, path);
    assert.match(html, /<p[^>]*lang="id">Maktabah Kitab<\/p>/u, path);
    assert.match(html, /window\.setTimeout\(\(\) => dismiss\(true\), 7500\)/u, path);
    assert.match(html, /Math\.max\(0, 700/u, path);
    if (path === "../index.html") {
      assert.match(html, /<style>[\s\S]*maktabah-splash/u, path);
      assert.match(html, /@media\(prefers-reduced-motion:reduce\)/u, path);
    } else {
      assert.match(html, /href="\/brand\/loading-screen\.css"/u, path);
    }
  }
  const sharedCss = await readFile(new URL("../public/brand/loading-screen.css", import.meta.url), "utf8");
  assert.match(sharedCss, /prefers-reduced-motion: reduce/u);
});
