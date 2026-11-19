function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function mountQuranSearch({
  root,
  query = "",
  reference = null,
  status = "ready",
  results = [],
  translate = (key) => key,
  formatNumber = (value) => String(value),
  onSearchSubmit = null,
  onRetry = null
} = {}) {
  if (!root?.ownerDocument) {
    throw new TypeError("Elemen pencarian Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  const section = createElement(document, "section", "quran-search-view");

  const header = createElement(document, "header", "quran-search-header");
  header.append(
    createElement(document, "h1", "quran-search-title", translate("quran.search.title")),
    createElement(
      document,
      "p",
      "quran-search-description",
      translate("quran.search.description")
    )
  );

  const form = createElement(document, "form", "quran-search-form");
  form.setAttribute("role", "search");
  const label = createElement(
    document,
    "label",
    "quran-search-label",
    translate("quran.search.contentLabel")
  );
  const input = createElement(document, "input", "quran-search-input");
  input.type = "search";
  input.name = "q";
  input.value = typeof query === "string" ? query : "";
  input.setAttribute("placeholder", translate("quran.search.contentPlaceholder"));
  label.append(input);
  const submit = createElement(
    document,
    "button",
    "quran-search-submit",
    translate("quran.search.submit")
  );
  submit.type = "submit";
  form.append(label, submit);
  form.addEventListener("submit", (event) => {
    event?.preventDefault?.();
    if (typeof onSearchSubmit === "function") onSearchSubmit(input.value ?? "");
  });

  section.append(header, form);

  if (reference && Number.isInteger(reference.surah)) {
    const card = createElement(document, "div", "quran-search-reference");
    const target = Number.isInteger(reference.ayah)
      ? `/quran/surah/${reference.surah}/${reference.ayah}`
      : `/quran/surah/${reference.surah}`;
    const text = Number.isInteger(reference.ayah)
      ? `${formatNumber(reference.surah)}:${formatNumber(reference.ayah)}`
      : `${formatNumber(reference.surah)}`;
    card.append(createElement(
      document,
      "p",
      "quran-search-reference-text",
      translate("quran.search.reference", { reference: text })
    ));
    const link = createElement(
      document,
      "a",
      "quran-search-reference-link",
      translate("quran.search.referenceAction")
    );
    link.setAttribute("href", target);
    card.append(link);
    section.append(card);
  }

  const searchStatus = createElement(document, "div", "quran-search-status");
  searchStatus.setAttribute("role", "status");
  searchStatus.setAttribute("aria-live", "polite");
  if (!input.value.trim()) {
    searchStatus.append(createElement(
      document,
      "p",
      "quran-search-message",
      translate("quran.search.prompt")
    ));
  } else if (status === "loading") {
    searchStatus.append(createElement(
      document,
      "p",
      "quran-search-message",
      translate("quran.search.loading")
    ));
  } else if (status === "error") {
    searchStatus.append(createElement(
      document,
      "p",
      "quran-search-message",
      translate("quran.search.error")
    ));
    if (typeof onRetry === "function") {
      const retry = createElement(
        document,
        "button",
        "quran-search-retry",
        translate("quran.search.retry")
      );
      retry.type = "button";
      retry.addEventListener("click", onRetry);
      searchStatus.append(retry);
    }
  } else if (Array.isArray(results) && results.length) {
    searchStatus.append(createElement(
      document,
      "p",
      "quran-search-message",
      translate("quran.search.results", { count: formatNumber(results.length) })
    ));
    const list = createElement(document, "ol", "quran-search-results");
    for (const result of results) {
      if (
        !Number.isInteger(result?.surah) || result.surah < 1 || result.surah > 114
        || !Number.isInteger(result?.ayah) || result.ayah < 1 || result.ayah > 286
      ) continue;

      const item = createElement(document, "li", "quran-search-result");
      const link = createElement(
        document,
        "a",
        "quran-search-result-link",
        `${formatNumber(result.surah)}:${formatNumber(result.ayah)}`
      );
      link.setAttribute("href", `/quran/surah/${result.surah}/${result.ayah}`);
      const arabic = createElement(
        document,
        "p",
        "quran-search-result-arabic",
        result.arabic
      );
      arabic.setAttribute("lang", "ar");
      arabic.setAttribute("dir", "rtl");
      arabic.setAttribute("translate", "no");
      item.append(link, arabic, createElement(
        document,
        "p",
        "quran-search-result-translation",
        result.translation
      ));
      list.append(item);
    }
    searchStatus.append(list);
  } else {
    searchStatus.append(createElement(
      document,
      "p",
      "quran-search-message",
      translate("quran.search.noResults")
    ));
  }
  section.append(searchStatus);

  root.replaceChildren(section);
  return { element: section, input };
}
