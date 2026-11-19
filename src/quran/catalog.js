import { findSurahs, normalizeSurahQuery } from "./domain.js";

const TABS = new Set(["surah", "juz", "revelation"]);
const REVELATION_PLACES = new Set(["all", "makkah", "madinah"]);

function compareNames(left, right, collator) {
  const leftName = left?.name_latin ?? "";
  const rightName = right?.name_latin ?? "";
  if (!leftName && rightName) return 1;
  if (leftName && !rightName) return -1;
  return collator.compare(leftName, rightName);
}

function searchJuzs(juzs, query) {
  const normalizedQuery = normalizeSurahQuery(query);
  if (!normalizedQuery) return juzs.slice();
  return juzs.filter((juz) =>
    normalizeSurahQuery(String(juz?.juz_number ?? juz?.id ?? "")).includes(normalizedQuery)
  );
}

export function selectQuranCatalog({
  chapters = [],
  juzs = [],
  tab = "surah",
  query = "",
  revelationPlace = "all",
  sortDirection = "asc",
  promotedSurahIds = [],
  locale = "id"
} = {}) {
  const selectedTab = TABS.has(tab) ? tab : "surah";
  const direction = sortDirection === "desc" ? -1 : 1;
  const source = selectedTab === "juz" ? juzs : chapters;
  let items = Array.isArray(source) ? source.slice() : [];

  if (selectedTab !== "juz") {
    if (selectedTab === "revelation") {
      items = items.filter((chapter) => Number.isFinite(chapter?.revelation_order));
    }
    if (REVELATION_PLACES.has(revelationPlace) && revelationPlace !== "all") {
      items = items.filter((chapter) => chapter?.revelation_place === revelationPlace);
    }
    items = findSurahs(items, query);
  } else {
    items = searchJuzs(items, query);
  }

  const numberKey = selectedTab === "juz"
    ? "juz_number"
    : selectedTab === "revelation"
      ? "revelation_order"
      : "id";
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
  items.sort((left, right) => {
    const leftNumber = left?.[numberKey];
    const rightNumber = right?.[numberKey];
    const leftValid = Number.isFinite(leftNumber);
    const rightValid = Number.isFinite(rightNumber);
    if (leftValid !== rightValid) return leftValid ? -1 : 1;
    if (leftValid) return (leftNumber - rightNumber) * direction;
    return compareNames(left, right, collator) * direction;
  });

  const promotedIds = new Set(
    Array.isArray(promotedSurahIds)
      ? promotedSurahIds.filter((id) => Number.isInteger(id) && id > 0)
      : []
  );
  const promotedItems = selectedTab === "surah"
    ? items.filter((chapter) => promotedIds.has(chapter.id))
    : [];

  return { tab: selectedTab, items, promotedItems };
}

export function getQuranCatalogStatus({ status, error, items = [] } = {}) {
  if (status === "loading") return "loading";
  if (status === "error") {
    return error?.code === "QURAN_UNAVAILABLE" ? "unavailable" : "error";
  }
  if (status === "ready") return items.length ? "ready" : "empty";
  return "unavailable";
}
