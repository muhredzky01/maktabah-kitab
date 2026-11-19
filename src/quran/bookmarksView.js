function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function parseKey(key) {
  const match = /^([1-9]\d*):([1-9]\d*)$/u.exec(String(key || ""));
  if (!match) return null;
  return { surah: Number(match[1]), ayah: Number(match[2]) };
}

/**
 * `/quran/bookmarks` (Fase 2/4/5). Stored data is only the verse key plus an
 * optional user label; translation snippets are requested from the API and
 * never persisted.
 */
export function mountQuranBookmarks({
  root,
  chapters = [],
  bookmarks = [],
  pinnedKeys = [],
  target = null,
  progress = null,
  translate = (key) => key,
  formatNumber = (value) => String(value),
  onRemove = () => {},
  onRename = null,
  onSetTarget = null,
  loadSnippet = null
} = {}) {
  if (!root?.ownerDocument) {
    throw new TypeError("Elemen bookmark Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const chapterList = Array.isArray(chapters) ? chapters : [];
  const items = Array.isArray(bookmarks) ? bookmarks : [];

  const section = createElement(document, "section", "quran-bookmarks-view");
  const header = createElement(document, "header", "quran-bookmarks-header");
  header.append(
    createElement(document, "h1", "quran-bookmarks-title", translate("quran.bookmarks.title")),
    createElement(
      document,
      "p",
      "quran-bookmarks-description",
      translate("quran.bookmarks.description")
    )
  );
  section.append(header);

  const back = createElement(
    document,
    "a",
    "quran-bookmarks-back",
    translate("quran.reader.back")
  );
  back.setAttribute("href", "/quran");
  section.append(back);

  // Compare needs two pinned references; it never carries verse text.
  const pins = (Array.isArray(pinnedKeys) ? pinnedKeys : [])
    .filter((key) => parseKey(key));
  if (pins.length >= 2) {
    const compare = createElement(
      document,
      "a",
      "quran-bookmarks-compare-link",
      translate("quran.compare.title")
    );
    compare.setAttribute(
      "href",
      `/quran/compare?a=${encodeURIComponent(pins[0])}&b=${encodeURIComponent(pins[1])}`
    );
    section.append(compare);
  }

  if (target && Number.isInteger(target.dailyVerses)) {
    const done = Number.isInteger(progress?.verses) ? progress.verses : 0;
    const card = createElement(document, "section", "quran-target-card");
    card.append(
      createElement(document, "h2", "quran-target-title", translate("quran.target.title")),
      createElement(
        document,
        "p",
        "quran-target-progress",
        translate("quran.target.progress", {
          done: formatNumber(done),
          target: formatNumber(target.dailyVerses)
        })
      )
    );
    section.append(card);
  }

  if (typeof onSetTarget === "function") {
    const form = createElement(document, "form", "quran-target-form");
    const label = createElement(document, "label", "quran-target-label");
    label.append(createElement(
      document,
      "span",
      "quran-target-label-text",
      translate("quran.target.label")
    ));
    const input = createElement(document, "input", "quran-target-input");
    input.type = "number";
    input.min = "1";
    input.max = "1000";
    input.step = "1";
    input.value = String(target?.dailyVerses ?? 10);
    input.setAttribute("aria-label", translate("quran.target.label"));
    label.append(input);
    const submit = createElement(
      document,
      "button",
      "quran-target-save",
      translate("quran.target.set")
    );
    submit.type = "submit";
    form.append(label, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault?.();
      onSetTarget(Number(input.value));
    });
    section.append(form);
  }

  if (items.length === 0) {
    const empty = createElement(
      document,
      "p",
      "quran-bookmarks-empty",
      translate("quran.bookmarks.empty")
    );
    section.append(empty);
    root.replaceChildren(section);
    return { element: section, refresh: () => {} };
  }

  const list = createElement(document, "ul", "quran-bookmarks-list");
  for (const bookmark of items) {
    const parsed = parseKey(bookmark?.key);
    if (!parsed) continue;
    const chapter = chapterList.find((entry) => entry.id === parsed.surah);
    const item = createElement(document, "li", "quran-bookmark-item");
    item.setAttribute("data-verse-key", bookmark.key);

    const link = createElement(
      document,
      "a",
      "quran-bookmark-link",
      `${chapter?.name_latin ?? translate("quran.bookmarks.surah", {
        number: formatNumber(parsed.surah)
      })} · ${formatNumber(parsed.surah)}:${formatNumber(parsed.ayah)}`
    );
    link.setAttribute("href", `/quran/surah/${parsed.surah}/${parsed.ayah}`);
    item.append(link);

    if (typeof bookmark.label === "string" && bookmark.label) {
      item.append(createElement(
        document,
        "span",
        "quran-bookmark-label-text",
        bookmark.label
      ));
    }

    if (typeof onRename === "function") {
      const labelInput = createElement(document, "input", "quran-bookmark-label");
      labelInput.type = "text";
      labelInput.value = bookmark.label ?? "";
      labelInput.setAttribute(
        "placeholder",
        translate("quran.bookmarks.labelPlaceholder")
      );
      labelInput.setAttribute(
        "aria-label",
        translate("quran.bookmarks.labelAria", { verseKey: bookmark.key })
      );
      labelInput.addEventListener("change", () => {
        onRename(bookmark.key, labelInput.value ?? "");
      });
      item.append(labelInput);
    }

    if (typeof loadSnippet === "function") {
      const snippet = createElement(document, "p", "quran-bookmark-snippet");
      snippet.setAttribute("aria-live", "polite");
      item.append(snippet);
      Promise.resolve()
        .then(() => loadSnippet(bookmark.key))
        .then((text) => {
          if (typeof text === "string" && text) snippet.textContent = text;
        })
        .catch(() => {});
    }

    const remove = createElement(
      document,
      "button",
      "quran-bookmark-remove",
      translate("quran.bookmarks.remove")
    );
    remove.type = "button";
    remove.setAttribute(
      "aria-label",
      translate("quran.bookmarks.removeAria", { verseKey: bookmark.key })
    );
    remove.addEventListener("click", () => {
      onRemove(bookmark.key);
      item.remove?.();
      if (!list.children?.length) {
        root.replaceChildren(section);
      }
    });
    item.append(remove);

    list.append(item);
  }

  section.append(list);
  root.replaceChildren(section);

  return { element: section, list };
}
