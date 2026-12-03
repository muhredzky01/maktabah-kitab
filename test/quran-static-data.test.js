import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createQuranDataClient } from "../src/quran/data.js";

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    }
  };
}

test("loadsOnlySameOriginVersionedData", async () => {
  const paths = [];
  const manifest = { version: 1 };
  const client = createQuranDataClient({
    basePath: "/data/quran/v1",
    fetchImpl: async (path, options) => {
      paths.push([path, options]);
      return jsonResponse(manifest);
    }
  });

  const [first, second] = await Promise.all([
    client.loadManifest(),
    client.loadManifest()
  ]);

  assert.equal(first, manifest);
  assert.equal(second, manifest);
  assert.equal(paths.length, 1);
  assert.equal(paths[0][0], "/data/quran/v1/manifest.json");
  assert.equal(paths[0][1].credentials, "same-origin");
});

test("rejectsMalformedStaticDataAndCanRetry", async () => {
  let attempts = 0;
  const chapters = Array.from({ length: 114 }, (_, index) => ({
    id: index + 1,
    name_arabic: `سورة ${index + 1}`,
    name_latin: `Surah ${index + 1}`,
    name_english: `Chapter ${index + 1}`,
    verses_count: 7,
    revelation_place: "makkah",
    revelation_order: index + 1,
    bismillah_pre: index !== 0 && index !== 8
  }));
  const client = createQuranDataClient({
    fetchImpl: async () => {
      attempts += 1;
      return jsonResponse(attempts === 1 ? { chapters: [] } : chapters);
    }
  });

  await assert.rejects(client.loadChapters(), { code: "QURAN_DATA_INVALID" });
  assert.deepEqual(await client.loadChapters(), chapters);
  assert.equal(attempts, 2);
});

test("loadsTwentyAyahSlicesAsReaderRecords", async () => {
  const verses = Array.from({ length: 21 }, (_, index) => ({
    n: index + 1,
    ar: `Arabic ${index + 1}`,
    tr: `Terjemahan ${index + 1}`,
    fn: []
  }));
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse({ id: 1, verses })
  });

  const firstPage = await client.loadVersePage(1, 1);
  const secondPage = await client.loadVersePage(1, 2);

  assert.equal(firstPage.length, 20);
  assert.deepEqual(firstPage[0], {
    key: "1:1",
    chapterId: 1,
    ayah: 1,
    arabic: "Arabic 1",
    translations: [{
      resourceName: "Indonesian",
      text: "Terjemahan 1",
      footNotes: []
    }]
  });
  assert.deepEqual(secondPage.map((verse) => verse.ayah), [21]);
});

test("validatesSearchAndIndependentTafsirFiles", async () => {
  const requests = [];
  const client = createQuranDataClient({
    fetchImpl: async (path) => {
      requests.push(path);
      if (path.endsWith("/search/id.json")) {
        return jsonResponse([{ key: "2:255", surah: 2, ayah: 255, text: "ayat kursi" }]);
      }
      if (path.endsWith("/tafsir/ibn-kathir/catalog.json")) {
        return jsonResponse({
          sourceId: "ibn-kathir",
          volumes: [{ volume: 1, parts: [{ part: 1, pageCount: 2, file: "part1.json" }] }]
        });
      }
      return jsonResponse({
        sourceId: "ibn-kathir",
        volume: 1,
        part: 1,
        pages: [
          { pdfPage: 1, text: "Tafsir text", method: "pdf-text", quality: "readable" }
        ]
      });
    }
  });

  const [index, catalog, part] = await Promise.all([
    client.loadSearchIndex("id"),
    client.loadTafsirCatalog("ibn-kathir"),
    client.loadTafsirPart("ibn-kathir", 1, 1)
  ]);

  assert.equal(index[0].key, "2:255");
  assert.equal(catalog.sourceId, "ibn-kathir");
  assert.equal(part.pages[0].pdfPage, 1);
  assert.ok(requests.every((path) => path.startsWith("/data/quran/v1/")));
  assert.ok(!("ayah" in part.pages[0]));
});

test("resolvesTabariPdfAssetsInsideTheVersionedDataRoot", async () => {
  const driveFileId = "1kIdCqTHnioKCnGbAfMgXfkMH5r3FtLxP";
  const client = createQuranDataClient({
    basePath: "/site/data/quran/v2",
    fetchImpl: async () => jsonResponse({
      sourceId: "tabari",
      volumes: [{
        volume: 1,
        parts: [{
          part: 1,
          pageCount: 123,
          pdfFile: "tafsir/tabari/pdfs/v1.pdf",
          driveFileId
        }]
      }]
    })
  });

  const catalog = await client.loadTafsirCatalog("tabari");

  assert.equal(
    catalog.volumes[0].parts[0].pdfUrl,
    "/site/data/quran/v2/tafsir/tabari/pdfs/v1.pdf"
  );
  assert.equal(
    catalog.volumes[0].parts[0].pdfPreviewUrl,
    `https://drive.google.com/file/d/${driveFileId}/preview`
  );
  assert.equal(
    catalog.volumes[0].parts[0].pdfDownloadUrl,
    `https://drive.google.com/uc?export=download&id=${driveFileId}`
  );
});

test("providesValidDrivePreviewsForAllTwentySixTabariVolumes", async () => {
  const catalogFile = new URL(
    "../public/data/quran/v1/tafsir/tabari/catalog.json",
    import.meta.url
  );
  const catalogData = JSON.parse(await readFile(catalogFile, "utf8"));
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse(catalogData)
  });

  const catalog = await client.loadTafsirCatalog("tabari");

  assert.equal(catalog.volumes.length, 26);
  for (const [index, volume] of catalog.volumes.entries()) {
    const [part] = volume.parts;
    assert.equal(volume.volume, index + 1);
    assert.match(part.pdfPreviewUrl, /^https:\/\/drive\.google\.com\/file\/d\/[^/]+\/preview$/u);
    assert.match(part.pdfDownloadUrl, /^https:\/\/drive\.google\.com\/uc\?export=download&id=[^&]+$/u);
  }
});

test("rejectsInvalidTafsirDriveFileIds", async () => {
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse({
      sourceId: "tabari",
      volumes: [{
        volume: 1,
        parts: [{
          part: 1,
          pageCount: 123,
          pdfFile: "tafsir/tabari/pdfs/v1.pdf",
          driveFileId: "https://example.com/file.pdf"
        }]
      }]
    })
  });

  await assert.rejects(client.loadTafsirCatalog("tabari"), {
    code: "QURAN_DATA_INVALID"
  });
});

test("resolvesQurtubiAndIbnKathirPdfAssetsInsideTheVersionedDataRoot", async () => {
  const pdfFiles = {
    qurtubi: "tafsir/qurtubi/pdfs/v1.pdf",
    "ibn-kathir": "tafsir/ibn-kathir/pdfs/v1-part1.pdf"
  };
  const client = createQuranDataClient({
    basePath: "/site/data/quran/v2",
    fetchImpl: async (path) => {
      const sourceId = Object.keys(pdfFiles).find((key) => (
        path.endsWith(`/tafsir/${key}/catalog.json`)
      ));
      return jsonResponse({
        sourceId,
        volumes: [{
          volume: 1,
          parts: [{ part: 1, pageCount: 123, pdfFile: pdfFiles[sourceId] }]
        }]
      });
    }
  });

  for (const [sourceId, pdfFile] of Object.entries(pdfFiles)) {
    const catalog = await client.loadTafsirCatalog(sourceId);
    assert.equal(
      catalog.volumes[0].parts[0].pdfUrl,
      `/site/data/quran/v2/${pdfFile}`
    );
  }
});

test("rejectsTafsirAyahMappingsAndInvalidJuzMetadata", async () => {
  const client = createQuranDataClient({
    fetchImpl: async (path) => {
      if (path.endsWith("/juzs.json")) {
        return jsonResponse([{ juz_number: 1, verse_mapping: {} }]);
      }
      return jsonResponse({
        sourceId: "ibn-kathir",
        volume: 1,
        part: 1,
        pages: [{
          pdfPage: 1,
          text: "Tafsir text",
          method: "pdf-text",
          quality: "readable",
          ayah: "2:255"
        }]
      });
    }
  });

  await assert.rejects(client.loadJuzs(), { code: "QURAN_DATA_INVALID" });
  await assert.rejects(
    client.loadTafsirPart("ibn-kathir", 1, 1),
    { code: "QURAN_DATA_INVALID" }
  );
});

test("rejectsIncorrectBismillahMetadata", async () => {
  const chapters = Array.from({ length: 114 }, (_, index) => ({
    id: index + 1,
    name_arabic: `سورة ${index + 1}`,
    name_latin: `Surah ${index + 1}`,
    name_english: `Chapter ${index + 1}`,
    verses_count: 7,
    revelation_place: "makkah",
    revelation_order: index + 1,
    bismillah_pre: index !== 0 && index !== 8
  }));
  chapters[8].bismillah_pre = true;
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse(chapters)
  });

  await assert.rejects(client.loadChapters(), { code: "QURAN_DATA_INVALID" });
});

test("rejectsTafsirPartWithoutPdfPages", async () => {
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse({
      sourceId: "ibn-kathir",
      volume: 1,
      part: 1,
      pages: []
    })
  });

  await assert.rejects(
    client.loadTafsirPart("ibn-kathir", 1, 1),
    { code: "QURAN_DATA_INVALID" }
  );
});

test("requiresTafsirPagesToStartAtPdfPageOne", async () => {
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse({
      sourceId: "ibn-kathir",
      volume: 1,
      part: 1,
      pages: [{
        pdfPage: 2,
        text: "Tafsir text",
        method: "pdf-text",
        quality: "readable"
      }]
    })
  });

  await assert.rejects(
    client.loadTafsirPart("ibn-kathir", 1, 1),
    { code: "QURAN_DATA_INVALID" }
  );
});

test("requiresConfidenceForOcrPages", async () => {
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse({
      sourceId: "ibn-kathir",
      volume: 1,
      part: 1,
      pages: [{
        pdfPage: 1,
        text: "OCR text",
        method: "ocr",
        quality: "readable"
      }]
    })
  });

  await assert.rejects(
    client.loadTafsirPart("ibn-kathir", 1, 1),
    { code: "QURAN_DATA_INVALID" }
  );
});

test("requiresUnavailableTafsirPagesToHaveNoText", async () => {
  const client = createQuranDataClient({
    fetchImpl: async () => jsonResponse({
      sourceId: "ibn-kathir",
      volume: 1,
      part: 1,
      pages: [{
        pdfPage: 1,
        text: "Text must not be shown",
        method: "unavailable",
        quality: "blank"
      }]
    })
  });

  await assert.rejects(
    client.loadTafsirPart("ibn-kathir", 1, 1),
    { code: "QURAN_DATA_INVALID" }
  );
});

