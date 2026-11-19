function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeColumn(document, verse, chapter, index, {
  translate,
  formatNumber,
  onRemovePin
}) {
  const column = createElement(document, "article", "quran-compare-column");
  column.setAttribute("data-column", String(index));

  if (!verse) {
    column.append(
      createElement(
        document,
        "p",
        "quran-compare-empty",
        translate("quran.compare.missing")
      ),
      createElement(
        document,
        "p",
        "quran-compare-hint",
        translate("quran.compare.hint")
      )
    );
    return column;
  }

  const heading = createElement(
    document,
    "h2",
    "quran-compare-title",
    `${chapter?.name_latin ?? translate("quran.compare.surah", {
      number: formatNumber(verse.chapterId)
    })} · ${formatNumber(verse.chapterId)}:${formatNumber(verse.ayah)}`
  );
  column.append(heading);

  const arabic = createElement(document, "p", "quran-compare-arabic", verse.arabic);
  arabic.setAttribute("lang", "ar");
  arabic.setAttribute("dir", "rtl");
  arabic.setAttribute("translate", "no");
  column.append(arabic);

  for (const translation of verse.translations || []) {
    const block = createElement(
      document,
      "p",
      "quran-compare-translation",
      translation.text
    );
    block.setAttribute("dir", "ltr");
    block.setAttribute("translate", "no");
    column.append(block);
  }

  if (typeof onRemovePin === "function") {
    const remove = createElement(
      document,
      "button",
      "quran-compare-remove",
      translate("quran.compare.removePin")
    );
    remove.type = "button";
    remove.addEventListener("click", () => onRemovePin(verse.key));
    column.append(remove);
  }

  return column;
}

/** `/quran/compare?a=2:255&b=3:7` — pinned verses side by side (Fase 4). */
export function mountQuranCompare({
  root,
  verses = [],
  chapters = [],
  translate = (key) => key,
  formatNumber = (value) => String(value),
  onRemovePin = null
} = {}) {
  if (!root?.ownerDocument) {
    throw new TypeError("Elemen perbandingan Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const chapterList = Array.isArray(chapters) ? chapters : [];
  const section = createElement(document, "section", "quran-compare-view");

  const header = createElement(document, "header", "quran-compare-header");
  header.append(
    createElement(document, "h1", "quran-compare-heading", translate("quran.compare.title")),
    createElement(
      document,
      "p",
      "quran-compare-description",
      translate("quran.compare.description")
    )
  );
  const back = createElement(
    document,
    "a",
    "quran-compare-back",
    translate("quran.reader.back")
  );
  back.setAttribute("href", "/quran");
  section.append(header, back);

  const grid = createElement(document, "div", "quran-compare-grid");
  const pair = [verses[0] ?? null, verses[1] ?? null];
  for (const [index, verse] of pair.entries()) {
    const chapter = verse
      ? chapterList.find((entry) => entry.id === verse.chapterId) ?? null
      : null;
    grid.append(makeColumn(document, verse, chapter, index, {
      translate,
      formatNumber,
      onRemovePin
    }));
  }
  section.append(grid);
  root.replaceChildren(section);

  return { element: section, pair };
}
