import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchDriveApiPages,
  isNonBookEntry,
  normalizeBookTitle,
  parseDriveApiPage,
  parseFolderItems
} from "../src/driveCatalog.js";

test("parses public Drive folder and PDF rows, decoding HTML entities", () => {
  const html = `
    <div data-id="folder123" jsname="vtaz5c" data-tooltip="Bahasa Indonesia Shared folder"></div>
    <div data-id="book123" jsname="vtaz5c" data-tooltip="Fiqih &amp; Ibadah.pdf PDF"></div>
    <div data-id="book456" jsname="vtaz5c" data-tooltip="Kitab Tanpa Ekstensi PDF"></div>
  `;

  assert.deepEqual(parseFolderItems(html), [
    { id: "folder123", name: "Bahasa Indonesia", type: "folder", format: null },
    { id: "book123", name: "Fiqih & Ibadah.pdf", type: "file", format: "pdf" },
    { id: "book456", name: "Kitab Tanpa Ekstensi", type: "file", format: "pdf" }
  ]);
});

test("parses public MP4 lessons from Drive HTML listings", () => {
  const html = '<div data-id="video123" jsname="vtaz5c" data-tooltip="56.mp4 MP4"></div>';

  assert.deepEqual(parseFolderItems(html), [
    { id: "video123", name: "56.mp4", type: "file", format: "mp4" }
  ]);
});

test("parses Drive API rows and preserves the next-page cursor", () => {
  const response = [
    [
      ["file123", ["folder456"], "Kitab & Fiqih.pdf", "application/pdf"],
      ["folder789", ["folder456"], "Bahasa Indonesia", "application/vnd.google-apps.folder"]
    ],
    "next-page-cursor",
    [2, 5]
  ];

  assert.deepEqual(parseDriveApiPage(response), {
    items: [
      { id: "file123", name: "Kitab & Fiqih.pdf", type: "file", format: "pdf" },
      { id: "folder789", name: "Bahasa Indonesia", type: "folder", format: null }
    ],
    nextPageToken: "next-page-cursor"
  });
});

test("parses MP4 lessons from Drive API rows", () => {
  const response = [
    [["video123", ["folder456"], "56.mp4", "video/mp4"]],
    "",
    [2, 5]
  ];

  assert.deepEqual(parseDriveApiPage(response), {
    items: [{ id: "video123", name: "56.mp4", type: "file", format: "mp4" }],
    nextPageToken: null
  });
});

test("fetches every Drive API page before returning a folder listing", async () => {
  const cursors = [];
  const pages = [
    [[["file123", ["folder456"], "Kitab Pertama.pdf", "application/pdf"]], "next-page-cursor", [2, 5]],
    [[["file789", ["folder456"], "Kitab Kedua.pdf", "application/pdf"]], "", [2, 5]]
  ];

  const result = await fetchDriveApiPages("folder456", ["public-key"], async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.deepEqual(request[0][43], [["folder456", 0]]);
    assert.equal(options.headers.referer, "https://drive.google.com/");
    assert.equal(options.headers["content-type"], "application/json+protobuf");
    cursors.push(request[1][1]);
    return { ok: true, json: async () => pages.shift() };
  });

  assert.deepEqual(cursors, ["", "next-page-cursor"]);
  assert.deepEqual(result.items.map((item) => item.name), ["Kitab Pertama.pdf", "Kitab Kedua.pdf"]);
});

test("filters promotional entries without excluding legitimate kitab titles", () => {
  assert.equal(isNonBookEntry("📌 PROMO - Jasa Copy Kumpulan Kitab.pdf", []), true);
  assert.equal(isNonBookEntry("Info Akses Gdrive Kitab.pdf", []), true);
  assert.equal(isNonBookEntry("Shortcut to", ["Akses Gdrive & Jasa Copy"]), true);
  assert.equal(isNonBookEntry("Fiqih Jual Beli.pdf", ["Rumah Fiqh Indonesia"]), false);
});

test("normalizes title whitespace without changing words or punctuation", () => {
  assert.equal(normalizeBookTitle("  JAWABUL MASAIL  2  "), "JAWABUL MASAIL 2");
  assert.equal(normalizeBookTitle("  تحفة المحتاج  ج1  "), "تحفة المحتاج ج1");
});

test("formats Arabic ayn transliteration with the proper character", () => {
  assert.equal(normalizeBookTitle("'Ilal Al-Hadist"), "ʿIlal Al-Hadist");
  assert.equal(normalizeBookTitle("Terj 'Uqala Al Majanin"), "Terj ʿUqala Al Majanin");
});
