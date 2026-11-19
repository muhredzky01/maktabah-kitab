import assert from "node:assert/strict";
import test from "node:test";
import * as readerData from "../src/catalog.js";
import { getOutlinePage } from "../src/catalog.js";
import { shouldUsePdfJsReader } from "../src/readerPolicy.js";
import { createBookOutlineLoader } from "../src/outlineLoader.js";
import * as pdfPageWindow from "../src/pdfPageWindow.js";

test("PDF reading prepares only nearby pages and keeps the requested page in range", () => {
  assert.deepEqual(pdfPageWindow.getPdfRenderPageNumbers(1, 735), [1, 2, 3]);
  assert.deepEqual(pdfPageWindow.getPdfRenderPageNumbers(20, 735), [18, 19, 20, 21, 22]);
  assert.deepEqual(pdfPageWindow.getPdfRenderPageNumbers(735, 735), [733, 734, 735]);
  assert.deepEqual(pdfPageWindow.getPdfRenderPageNumbers(0, 735), []);
  assert.deepEqual(pdfPageWindow.getPdfRenderPageNumbers(736, 735), []);
});

test("PDF virtual page windows keep only nearby shells while preserving scroll positions", () => {
  assert.equal(typeof pdfPageWindow.getPdfRenderPageWindow, "function");
  assert.deepEqual(pdfPageWindow.getPdfRenderPageWindow(1, 1698), {
    first: 1,
    last: 3,
    pagesBefore: 0,
    pagesAfter: 1695
  });
  assert.deepEqual(pdfPageWindow.getPdfRenderPageWindow(20, 1698), {
    first: 18,
    last: 22,
    pagesBefore: 17,
    pagesAfter: 1676
  });
  assert.deepEqual(pdfPageWindow.getPdfRenderPageWindow(1698, 1698), {
    first: 1696,
    last: 1698,
    pagesBefore: 1695,
    pagesAfter: 0
  });
  assert.equal(pdfPageWindow.getPdfPageAtScroll(0, 900, 18, 1698), 1);
  assert.equal(pdfPageWindow.getPdfPageAtScroll(1836, 900, 18, 1698), 3);
  assert.equal(pdfPageWindow.getPdfPageAtScroll(-10, 900, 18, 1698), 1);
});

test("book outline pages retain every entry and search across the full contents", () => {
  const outline = [
    { title: "Bab Akidah", page: 1 },
    { title: "Bab Fikih", page: 2 },
    { title: "Bab Hadis", page: 3 }
  ];

  assert.deepEqual(getOutlinePage(outline, { page: 2, pageSize: 2 }), {
    entries: [{ title: "Bab Hadis", page: 3 }],
    page: 2,
    pageCount: 2,
    total: 3
  });
  assert.deepEqual(getOutlinePage(outline, { query: "fikih", pageSize: 2 }), {
    entries: [{ title: "Bab Fikih", page: 2 }],
    page: 1,
    pageCount: 1,
    total: 1
  });
});

test("book outline loader fetches only available outlines and caches successful data", async () => {
  let fetchCount = 0;
  const loadOutline = createBookOutlineLoader(async (bookId) => {
    fetchCount += 1;
    assert.equal(bookId, "local-book");
    return {
      outlineSource: "pdf-outline",
      pageCount: 8,
      outline: [{ title: "Bab pertama", page: 3 }]
    };
  });
  const book = { id: "local-book", outlineAvailable: true };

  assert.deepEqual(await loadOutline({ id: "no-outline" }), []);
  assert.deepEqual(await loadOutline(book), [{ title: "Bab pertama", page: 3 }]);
  assert.deepEqual(await loadOutline(book), [{ title: "Bab pertama", page: 3 }]);
  assert.equal(fetchCount, 1);
});

test("Cloudflare kitab PDFs use the in-app reader while Drive PDFs keep their preview", () => {
  assert.equal(shouldUsePdfJsReader({ mediaKey: "kumpulan-kitab/book.pdf" }), true);
  assert.equal(shouldUsePdfJsReader({ id: "drive-book", previewUrl: "https://drive.google.com/preview" }), false);
});

test("PDF.js preserves progressive range loading for URLs and accepts local PDF bytes", async () => {
  let readerOptions;
  try {
    readerOptions = await import("../src/pdfDocumentOptions.js");
  } catch (error) {
    assert.fail(`Expected PDF document options to load; received ${error.message}`);
  }

  const url = "https://media.example/book.pdf";
  assert.deepEqual(readerOptions.getPdfDocumentOptions(url), {
    url,
    rangeChunkSize: 131072,
    disableAutoFetch: true,
    disableStream: true
  });

  const data = new Uint8Array([37, 80, 68, 70]);
  assert.deepEqual(readerOptions.getPdfDocumentOptions(data), { data });
  assert.throws(() => readerOptions.getPdfDocumentOptions(""), /PDF source/i);
});

test("book outline contains only entries from a verified source", () => {
  const outline = readerData.getBookOutline?.({
    outlineSource: "pdf-outline",
    pageCount: 20,
    outline: [
      { title: "Mühim Hatırlatma", page: 10 },
      { title: "Din", page: 11 },
      { title: "Tanpa halaman", page: 0 },
      { title: "", page: 12 }
    ]
  }) ?? [];

  assert.deepEqual(outline, [
    { title: "Mühim Hatırlatma", page: 10 },
    { title: "Din", page: 11 }
  ]);
});

test("unverified or absent outline data is not presented as a table of contents", () => {
  const outline = readerData.getBookOutline?.({
    outline: [{ title: "Tebakan", page: 1 }]
  }) ?? [];

  assert.deepEqual(outline, []);
});

test("text edition is available only with permission and human review of every page", () => {
  const edition = {
    permission: "approved",
    permissionEvidence: "public-domain-license",
    pageCount: 2,
    pages: [
      { page: 1, reviewStatus: "human-reviewed", text: "Naskah pertama." },
      { page: 2, reviewStatus: "human-reviewed", text: "Naskah kedua." }
    ]
  };
  const incomplete = {
    ...edition,
    pageCount: 3,
    pages: [...edition.pages, { page: 3, reviewStatus: "pending", text: "Belum ditinjau." }]
  };
  const missingPage = { ...edition, pageCount: 3 };

  assert.equal(readerData.getReviewedTextEdition?.({ textEdition: incomplete }) ?? null, null);
  assert.equal(readerData.getReviewedTextEdition?.({ textEdition: missingPage }) ?? null, null);
  assert.equal(readerData.getReviewedTextEdition?.({ textEdition: { ...edition, permission: "unknown" } }) ?? null, null);
  assert.deepEqual(readerData.getReviewedTextEdition?.({ textEdition: edition }) ?? null, edition);
});
