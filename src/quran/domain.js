const SURAH_COUNT = 114;
const MAX_AYAH_COUNT = 286;
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const TAFSIR_SOURCES = new Set(["qurtubi", "tabari", "ibn-kathir"]);

function parseNumber(value) {
  const normalized = String(value).replace(/[٠-٩]/gu, (digit) =>
    String(ARABIC_DIGITS.indexOf(digit))
  );
  if (!/^\d+$/u.test(normalized)) return null;

  const number = Number(normalized);
  return Number.isSafeInteger(number) ? number : null;
}

function isValidSurah(surah) {
  return Number.isInteger(surah) && surah >= 1 && surah <= SURAH_COUNT;
}

export function parseQuranReference(value) {
  if (typeof value !== "string") return null;

  const parts = value.trim().split(":");
  if (parts.length > 2 || parts.some((part) => part.trim() === "")) return null;

  const surah = parseNumber(parts[0].trim());
  if (!isValidSurah(surah)) return null;
  if (parts.length === 1) return { surah };

  const ayahPart = parts[1].trim();
  if (ayahPart.includes("-")) {
    const range = ayahPart.split("-");
    if (range.length === 2 && range[0].trim() && range[1].trim()) {
      const startNum = parseNumber(range[0].trim());
      const endNum = parseNumber(range[1].trim());
      if (
        Number.isInteger(startNum) && startNum >= 1 && startNum <= MAX_AYAH_COUNT &&
        Number.isInteger(endNum) && endNum >= 1 && endNum <= MAX_AYAH_COUNT &&
        startNum <= endNum
      ) {
        return { surah, ayah: startNum, endAyah: endNum };
      }
    }
    return null;
  }

  const ayah = parseNumber(ayahPart);
  if (!Number.isInteger(ayah) || ayah < 1 || ayah > MAX_AYAH_COUNT) return null;
  return { surah, ayah };
}

export function parseQuranRoute(path) {
  let url;
  try {
    url = new URL(path, "https://maktabah.invalid");
  } catch {
    return { type: "not-found" };
  }

  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] !== "quran") return { type: "not-found" };
  if (parts.length === 1) return { type: "catalog" };
  if (parts.length === 2 && parts[1] === "mushaf") {
    const rawPage = parseNumber(url.searchParams.get("page") ?? "1");
    if (!Number.isInteger(rawPage) || rawPage < 1 || rawPage > 604) {
      return { type: "mushaf", page: 1 };
    }
    return { type: "mushaf", page: rawPage };
  }
  if (parts.length === 2 && parts[1] === "bookmarks") {
    return { type: "redirect", url: "/quran" };
  }
  if (parts.length === 2 && parts[1] === "tafsir") {
    const sourceId = url.searchParams.get("source") ?? "ibn-kathir";
    const volume = parseNumber(url.searchParams.get("volume") ?? "1");
    const part = parseNumber(url.searchParams.get("part") ?? "1");
    const page = parseNumber(url.searchParams.get("page") ?? "1");
    if (
      url.searchParams.getAll("source").length > 1
      || url.searchParams.getAll("volume").length > 1
      || url.searchParams.getAll("part").length > 1
      || url.searchParams.getAll("page").length > 1
      || !TAFSIR_SOURCES.has(sourceId)
      || !Number.isInteger(volume) || volume < 1
      || !Number.isInteger(part) || part < 1
      || !Number.isInteger(page) || page < 1
    ) {
      return { type: "not-found" };
    }
    return {
      type: "tafsir",
      state: { sourceId, volume, part, page }
    };
  }
  if (parts.length === 2 && parts[1] === "search") {
    return { type: "search", query: url.searchParams.get("q") ?? "" };
  }
  if (parts.length === 2 && parts[1] === "compare") {
    return {
      type: "compare",
      a: url.searchParams.get("a") ?? "",
      b: url.searchParams.get("b") ?? ""
    };
  }
  if (parts.length === 3 && parts[1] === "juz") {
    const juzNum = parseNumber(parts[2]);
    if (Number.isInteger(juzNum) && juzNum >= 1 && juzNum <= 30) {
      return { type: "juz", juz: juzNum };
    }
    return { type: "not-found" };
  }

  if (parts.length === 2) {
    const reference = parseQuranReference(parts[1]);
    if (!reference) return { type: "not-found" };
    return {
      type: "redirect",
      url: `/quran/surah/${reference.surah}${reference.ayah ? `/${reference.ayah}` : ""}`
    };
  }

  const isCanonicalRoute = parts[1] === "surah";
  const isAliasRoute = parts.length === 3 && !isCanonicalRoute;
  if ((!isCanonicalRoute && !isAliasRoute) || parts.length < 3 || parts.length > 4) {
    return { type: "not-found" };
  }

  const reference = parseQuranReference(
    isCanonicalRoute ? parts.slice(2).join(":") : parts.slice(1).join(":")
  );
  if (!reference) return { type: "not-found" };
  if (isAliasRoute) {
    return {
      type: "redirect",
      url: `/quran/surah/${reference.surah}${reference.ayah ? `/${reference.ayah}` : ""}`
    };
  }
  return { type: "reader", ...reference };
}

export function normalizeSurahQuery(query) {
  if (typeof query !== "string") return "";
  return query
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[’'`]/gu, "")
    .replace(/-/gu, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
}

export function normalizePhoneticVariant(str) {
  if (typeof str !== "string") return "";
  return normalizeSurahQuery(str)
    .replace(/\b(al|el)\s+/gu, "")
    .replace(/ee/gu, "i")
    .replace(/oo/gu, "u")
    .replace(/ou/gu, "u")
    .replace(/aa/gu, "a")
    .replace(/dz|dh/gu, "d")
    .replace(/th/gu, "t")
    .replace(/sy|sh/gu, "s")
    .replace(/kh/gu, "k")
    .replace(/gh/gu, "g")
    .replace(/h\b/gu, "")
    .replace(/\s+/gu, "");
}

export function findSurahs(chapters, query) {
  if (!Array.isArray(chapters)) return [];
  const normalizedQuery = normalizeSurahQuery(query);
  if (!normalizedQuery) return chapters.slice();
  const phoneticQuery = normalizePhoneticVariant(query);

  return chapters.filter((chapter) => {
    const rawValues = [
      chapter?.id,
      chapter?.name_arabic,
      chapter?.name_latin,
      chapter?.name_id
    ].filter((value) => value !== undefined && value !== null);

    const searchableText = rawValues
      .map((value) => normalizeSurahQuery(String(value)))
      .join(" ");
    if (searchableText.includes(normalizedQuery)) return true;

    if (phoneticQuery) {
      const phoneticText = rawValues
        .map((value) => normalizePhoneticVariant(String(value)))
        .join(" ");
      if (phoneticText.includes(phoneticQuery)) return true;
    }

    return false;
  });
}
