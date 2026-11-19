import { createHash } from "node:crypto";

const EXPECTED_SURAH_COUNT = 114;
const EXPECTED_JUZ_COUNT = 30;

export class QuranMetadataError extends Error {
  constructor(message) {
    super(message);
    this.name = "QuranMetadataError";
    this.code = "QURAN_METADATA_INVALID";
  }
}

function decodeXmlAttribute(value) {
  const unrecognized = value.replace(
    /&(#x[0-9a-f]+|#[0-9]+|amp|apos|quot|lt|gt);/giu,
    ""
  );
  if (unrecognized.includes("&")) {
    throw new QuranMetadataError("Atribut XML memuat referensi karakter yang tidak dikenal.");
  }

  const decoded = value.replace(
    /&(#x[0-9a-f]+|#[0-9]+|amp|apos|quot|lt|gt);/giu,
    (entity, name) => {
      if (name === "amp") return "&";
      if (name === "apos") return "'";
      if (name === "quot") return '"';
      if (name === "lt") return "<";
      if (name === "gt") return ">";

      const codePoint = name[1].toLowerCase() === "x"
        ? Number.parseInt(name.slice(2), 16)
        : Number.parseInt(name.slice(1), 10);
      if (
        !Number.isInteger(codePoint) ||
        codePoint <= 0 ||
        codePoint > 0x10ffff ||
        (codePoint >= 0xd800 && codePoint <= 0xdfff)
      ) {
        throw new QuranMetadataError(`Referensi karakter XML tidak valid: ${entity}.`);
      }
      return String.fromCodePoint(codePoint);
    }
  );
  return decoded;
}

function parseAttributes(source) {
  const attributes = {};
  const pattern = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/uy;
  let position = 0;

  while (position < source.length) {
    while (/\s/u.test(source[position] ?? "")) position += 1;
    if (position === source.length) break;

    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) throw new QuranMetadataError("Atribut XML metadata tidak valid.");
    if (Object.hasOwn(attributes, match[1])) {
      throw new QuranMetadataError(`Atribut XML metadata duplikat: ${match[1]}.`);
    }
    attributes[match[1]] = decodeXmlAttribute(match[2] ?? match[3] ?? "");
    position = pattern.lastIndex;
  }

  return attributes;
}

function requiredAttribute(attributes, name) {
  const value = attributes[name];
  if (typeof value !== "string" || !value.length) {
    throw new QuranMetadataError(`Atribut metadata ${name} tidak tersedia.`);
  }
  return value;
}

function parsePositiveInteger(value, name, minimum = 1) {
  if (!/^\d+$/u.test(value)) {
    throw new QuranMetadataError(`Nilai metadata ${name} bukan bilangan bulat.`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum) {
    throw new QuranMetadataError(`Nilai metadata ${name} di luar rentang.`);
  }
  return number;
}

function sectionContents(xmlText, tagName) {
  const expression = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "gu");
  const matches = [...xmlText.matchAll(expression)];
  if (matches.length !== 1) {
    throw new QuranMetadataError(`Metadata harus memuat satu bagian ${tagName}.`);
  }
  return matches[0][1];
}

function parseEntries(section, tagName) {
  const expression = new RegExp(`<${tagName}\\b([^>]*)\\/\\s*>`, "gu");
  const entries = [...section.matchAll(expression)];
  if (!entries.length) {
    throw new QuranMetadataError(`Bagian metadata tidak memuat entri ${tagName}.`);
  }
  return entries.map((entry) => parseAttributes(entry[1].replace(/\/\s*$/u, "")));
}

function verseOffset(surah, ayah, chapters, starts) {
  const chapter = chapters[surah - 1];
  if (!chapter || ayah < 1 || ayah > chapter.verses_count) {
    throw new QuranMetadataError(`Batas juz ${surah}:${ayah} berada di luar surah.`);
  }
  return starts[surah - 1] + ayah - 1;
}

function createVerseMapping(startOffset, endOffset, chapters, starts) {
  const mapping = {};
  for (let index = 0; index < chapters.length; index += 1) {
    const chapterStart = starts[index];
    const chapterEnd = chapterStart + chapters[index].verses_count - 1;
    if (endOffset < chapterStart || startOffset > chapterEnd) continue;

    const firstAyah = Math.max(startOffset, chapterStart) - chapterStart + 1;
    const lastAyah = Math.min(endOffset, chapterEnd) - chapterStart + 1;
    mapping[index + 1] = `${firstAyah}-${lastAyah}`;
  }
  return mapping;
}

export function parseTanzilMetadata(xmlText) {
  if (typeof xmlText !== "string" || !xmlText.length) {
    throw new QuranMetadataError("Sumber metadata Tanzil kosong atau bukan teks.");
  }
  if (/<!DOCTYPE|<!ENTITY/iu.test(xmlText)) {
    throw new QuranMetadataError("Deklarasi DTD dan entitas XML eksternal tidak didukung.");
  }

  const rootMatch = xmlText.match(/<quran\b([^>]*)>/u);
  if (!rootMatch || !/<\/quran>\s*$/u.test(xmlText)) {
    throw new QuranMetadataError("Dokumen metadata Tanzil tidak memiliki elemen quran lengkap.");
  }
  const root = parseAttributes(rootMatch[1]);
  if (
    requiredAttribute(root, "type") !== "metadata" ||
    requiredAttribute(root, "version") !== "1.0"
  ) {
    throw new QuranMetadataError("Tipe atau versi metadata Tanzil tidak didukung.");
  }

  const chapters = parseEntries(sectionContents(xmlText, "suras"), "sura")
    .map((attributes, index) => {
      const id = parsePositiveInteger(requiredAttribute(attributes, "index"), "index");
      const versesCount = parsePositiveInteger(requiredAttribute(attributes, "ayas"), "ayas");
      const start = parsePositiveInteger(requiredAttribute(attributes, "start"), "start", 0);
      const type = requiredAttribute(attributes, "type");
      if (id !== index + 1) {
        throw new QuranMetadataError(`Urutan surah metadata tidak valid pada posisi ${index + 1}.`);
      }
      if (type !== "Meccan" && type !== "Medinan") {
        throw new QuranMetadataError(`Tempat turun surah ${id} tidak didukung.`);
      }

      return {
        id,
        name_arabic: requiredAttribute(attributes, "name"),
        name_latin: requiredAttribute(attributes, "tname"),
        name_english: requiredAttribute(attributes, "ename"),
        verses_count: versesCount,
        revelation_place: type === "Meccan" ? "makkah" : "madinah",
        revelation_order: parsePositiveInteger(requiredAttribute(attributes, "order"), "order"),
        bismillah_pre: id !== 1 && id !== 9,
        source_start: start
      };
    });

  if (chapters.length !== EXPECTED_SURAH_COUNT) {
    throw new QuranMetadataError(
      `Diharapkan ${EXPECTED_SURAH_COUNT} surah metadata; ditemukan ${chapters.length}.`
    );
  }

  const starts = [];
  let totalVerseCount = 0;
  for (const chapter of chapters) {
    if (chapter.source_start !== totalVerseCount) {
      throw new QuranMetadataError(
        `Awal surah ${chapter.id} tidak berurutan pada offset metadata ${chapter.source_start}.`
      );
    }
    starts.push(totalVerseCount);
    totalVerseCount += chapter.verses_count;
    delete chapter.source_start;
  }
  if (totalVerseCount !== 6_236) {
    throw new QuranMetadataError(`Metadata harus memuat 6.236 ayat; ditemukan ${totalVerseCount}.`);
  }

  const juzEntries = parseEntries(sectionContents(xmlText, "juzs"), "juz")
    .map((attributes, index) => {
      const juzNumber = parsePositiveInteger(requiredAttribute(attributes, "index"), "index");
      const surah = parsePositiveInteger(requiredAttribute(attributes, "sura"), "sura");
      const ayah = parsePositiveInteger(requiredAttribute(attributes, "aya"), "aya");
      if (juzNumber !== index + 1) {
        throw new QuranMetadataError(`Urutan juz metadata tidak valid pada posisi ${index + 1}.`);
      }
      return {
        juz_number: juzNumber,
        start: { surah, ayah },
        startOffset: verseOffset(surah, ayah, chapters, starts)
      };
    });

  if (
    juzEntries.length !== EXPECTED_JUZ_COUNT ||
    juzEntries[0]?.start.surah !== 1 ||
    juzEntries[0]?.start.ayah !== 1
  ) {
    throw new QuranMetadataError(
      `Metadata harus memuat 30 juz dan dimulai dari 1:1; ditemukan ${juzEntries.length} juz.`
    );
  }

  for (let index = 1; index < juzEntries.length; index += 1) {
    if (juzEntries[index].startOffset <= juzEntries[index - 1].startOffset) {
      throw new QuranMetadataError(`Batas awal juz ${index + 1} tidak berurutan.`);
    }
  }

  const juzs = juzEntries.map((juz, index) => {
    const nextJuz = juzEntries[index + 1];
    const endOffset = nextJuz ? nextJuz.startOffset - 1 : totalVerseCount - 1;
    return {
      juz_number: juz.juz_number,
      start: juz.start,
      verse_mapping: createVerseMapping(juz.startOffset, endOffset, chapters, starts)
    };
  });

  return {
    chapters,
    juzs,
    version: root.version,
    copyright: requiredAttribute(root, "copyright"),
    license: requiredAttribute(root, "license"),
    sourceSha256: createHash("sha256").update(xmlText, "utf8").digest("hex")
  };
}
