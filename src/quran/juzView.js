function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Maps provider juz metadata to surah entries. The verse range is copied from
 * `verse_mapping` verbatim; nothing is calculated from memory.
 */
export function getJuzSurahEntries(juz, chapters = []) {
  const mapping = juz?.verse_mapping;
  if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) return [];
  const chapterList = Array.isArray(chapters) ? chapters : [];

  return Object.entries(mapping)
    .map(([surahText, range]) => {
      const id = Number(surahText);
      if (!Number.isInteger(id) || id < 1 || id > 114) return null;
      if (typeof range !== "string" || !range.trim()) return null;
      const [startText] = range.split("-");
      const startAyah = Number(startText);
      const chapter = chapterList.find((entry) => entry.id === id);
      return {
        id,
        name: chapter?.name_latin ?? `${id}`,
        arabicName: chapter?.name_arabic ?? "",
        range,
        startAyah: Number.isInteger(startAyah) && startAyah > 0 ? startAyah : null
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.id - b.id);
}

/** `/quran/juz/{n}` — overview built from provider metadata (Fase 3). */
export function mountQuranJuz({
  root,
  juz = null,
  chapters = [],
  translate = (key) => key,
  formatNumber = (value) => String(value)
} = {}) {
  if (!root?.ownerDocument) {
    throw new TypeError("Elemen juz Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const section = createElement(document, "section", "quran-juz-view");
  const number = Number.isInteger(juz?.juz_number)
    ? juz.juz_number
    : Number.isInteger(juz?.id) ? juz.id : null;

  const header = createElement(document, "header", "quran-juz-header");
  header.append(
    createElement(
      document,
      "h1",
      "quran-juz-title",
      number
        ? translate("quran.juz.title", { number: formatNumber(number) })
        : translate("quran.juz.fallbackTitle")
    ),
    createElement(
      document,
      "p",
      "quran-juz-description",
      translate("quran.juz.description")
    )
  );
  const back = createElement(
    document,
    "a",
    "quran-juz-back",
    translate("quran.reader.back")
  );
  back.setAttribute("href", "/quran");
  section.append(header, back);

  const entries = getJuzSurahEntries(juz, chapters);
  if (!entries.length) {
    section.append(createElement(
      document,
      "p",
      "quran-juz-empty",
      translate("quran.juz.empty")
    ));
    root.replaceChildren(section);
    return { element: section, entries };
  }

  const list = createElement(document, "ul", "quran-juz-list");
  for (const entry of entries) {
    const item = createElement(document, "li", "quran-juz-item");
    const heading = createElement(
      document,
      "span",
      "quran-juz-surah",
      `${formatNumber(entry.id)}. ${entry.name}`
    );
    item.append(heading);
    if (entry.arabicName) {
      const arabic = createElement(
        document,
        "span",
        "quran-juz-arabic",
        entry.arabicName
      );
      arabic.setAttribute("lang", "ar");
      arabic.setAttribute("dir", "rtl");
      arabic.setAttribute("translate", "no");
      item.append(arabic);
    }
    item.append(createElement(
      document,
      "span",
      "quran-juz-range",
      translate("quran.juz.range", {
        surah: formatNumber(entry.id),
        range: entry.range
      })
    ));

    const target = Number.isInteger(entry.startAyah) && entry.startAyah > 0
      ? `/quran/surah/${entry.id}/${entry.startAyah}`
      : `/quran/surah/${entry.id}`;
    const link = createElement(
      document,
      "a",
      "quran-juz-open",
      translate("quran.openSurah")
    );
    link.setAttribute("href", target);
    item.append(link);
    list.append(item);
  }
  section.append(list);
  root.replaceChildren(section);

  return { element: section, entries };
}
