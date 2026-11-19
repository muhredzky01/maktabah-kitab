const DEFAULT_STATE = { sourceId: "ibn-kathir", volume: 1, part: 1, page: 1 };
const SOURCE_KEYS = {
  qurtubi: "quran.tafsir.source.qurtubi",
  tabari: "quran.tafsir.source.tabari",
  "ibn-kathir": "quran.tafsir.source.ibnKathir"
};
const LOW_CONFIDENCE_THRESHOLD = 50;

function createElement(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeRoute(state) {
  const params = new URLSearchParams({
    source: state.sourceId,
    volume: String(state.volume),
    part: String(state.part),
    page: String(state.page)
  });
  return `/quran/tafsir?${params}`;
}

function makeSelect(document, className, labelText, options, value, onChange) {
  const label = createElement(document, "label", "quran-tafsir-label", labelText);
  const select = createElement(document, "select", className);
  for (const option of options) {
    const item = createElement(document, "option", "", option.label);
    item.value = String(option.value);
    select.append(item);
  }
  select.value = String(value);
  select.addEventListener("change", onChange);
  label.append(select);
  return { label, select };
}

function orderedVolumes(catalog) {
  return catalog.volumes.slice().sort((a, b) => a.volume - b.volume);
}

function orderedParts(volume) {
  return volume.parts.slice().sort((a, b) => a.part - b.part);
}

function createPdfReaderRoot(document, translate) {
  const reader = createElement(document, "div", "pdfjs-reader quran-tafsir-pdf-reader");
  const toolbar = createElement(document, "div", "pdfjs-toolbar");
  toolbar.setAttribute("role", "group");
  toolbar.setAttribute("aria-label", translate("reader.pdf.controls"));
  const pageInput = createElement(document, "input");
  pageInput.type = "number";
  pageInput.min = "1";
  pageInput.value = "1";
  pageInput.inputMode = "numeric";
  pageInput.setAttribute("aria-label", translate("reader.page.number"));
  const total = createElement(document, "span", "pdfjs-page-total");
  total.append(
    document.createTextNode("/ "),
    createElement(document, "span", "pdfjs-page-total-value")
  );
  const zoomOut = createElement(document, "button", "pdfjs-control", "−");
  zoomOut.type = "button";
  zoomOut.dataset.pdfjsZoomOut = "";
  zoomOut.setAttribute("aria-label", translate("reader.zoomOut"));
  const zoomIn = createElement(document, "button", "pdfjs-control", "+");
  zoomIn.type = "button";
  zoomIn.dataset.pdfjsZoomIn = "";
  zoomIn.setAttribute("aria-label", translate("reader.zoomIn"));
  toolbar.append(pageInput, total, zoomOut, zoomIn);
  const status = createElement(document, "p", "pdfjs-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const viewport = createElement(document, "div", "pdfjs-page-viewport");
  viewport.append(createElement(document, "div", "pdfjs-pages"));
  reader.append(toolbar, status, viewport);
  return reader;
}

export function mountQuranTafsir({
  root,
  data,
  state = DEFAULT_STATE,
  translate = (key) => key,
  formatNumber = (value) => String(value),
  loadPdfReader = null,
  onNavigate = null
} = {}) {
  if (!root?.ownerDocument || !data) {
    throw new TypeError("Pembaca tafsir Al-Qur’an tidak tersedia.");
  }
  const document = root.ownerDocument;
  let destroyed = false;
  let pdfReader = null;

  function navigate(nextState) {
    if (typeof onNavigate === "function") onNavigate(makeRoute(nextState));
  }

  function renderError() {
    if (destroyed) return;
    const section = createElement(document, "section", "quran-tafsir-view");
    section.append(
      createElement(document, "h1", "quran-tafsir-title", translate("quran.tafsir.title")),
      createElement(document, "p", "quran-tafsir-status", translate("quran.tafsir.error"))
    );
    const retry = createElement(
      document,
      "button",
      "quran-tafsir-retry",
      translate("quran.retry")
    );
    retry.type = "button";
    retry.addEventListener("click", () => {
      root.replaceChildren();
      controller.ready = loadAndRender().catch(() => renderError());
    });
    section.append(retry);
    root.replaceChildren(section);
  }

  function renderPage(catalog, pageData) {
    if (destroyed) return;
    const volumes = orderedVolumes(catalog);
    const volume = volumes.find((entry) => entry.volume === state.volume);
    const part = volume?.parts.find((entry) => entry.part === state.part);
    const page = pageData?.pages.find((entry) => entry.pdfPage === state.page);
    const section = createElement(document, "section", "quran-tafsir-view");
    section.append(
      createElement(document, "h1", "quran-tafsir-title", translate("quran.tafsir.title")),
      createElement(document, "p", "quran-tafsir-description", translate("quran.tafsir.description"))
    );

    const controls = createElement(document, "div", "quran-tafsir-controls");
    const source = makeSelect(
      document,
      "quran-tafsir-source",
      translate("quran.tafsir.sourceLabel"),
      Object.entries(SOURCE_KEYS).map(([value, key]) => ({
        value,
        label: translate(key)
      })),
      state.sourceId,
      (event) => {
        const sourceId = event.target.value;
        navigate({ ...DEFAULT_STATE, sourceId });
      }
    );
    const volumeSelect = makeSelect(
      document,
      "quran-tafsir-volume",
      translate("quran.tafsir.volumeLabel"),
      volumes.map((entry) => ({
        value: entry.volume,
        label: formatNumber(entry.volume)
      })),
      state.volume,
      (event) => {
        const nextVolume = volumes.find((entry) => entry.volume === Number(event.target.value));
        const nextPart = orderedParts(nextVolume)[0];
        navigate({
          sourceId: state.sourceId,
          volume: nextVolume.volume,
          part: nextPart.part,
          page: 1
        });
      }
    );
    const parts = volume ? orderedParts(volume) : [];
    const partSelect = makeSelect(
      document,
      "quran-tafsir-part",
      translate("quran.tafsir.partLabel"),
      parts.map((entry) => ({ value: entry.part, label: formatNumber(entry.part) })),
      state.part,
      (event) => navigate({
        sourceId: state.sourceId,
        volume: state.volume,
        part: Number(event.target.value),
        page: 1
      })
    );
    controls.append(source.label, volumeSelect.label, partSelect.label);
    section.append(controls);
    const back = createElement(
      document,
      "a",
      "quran-tafsir-back",
      translate("quran.reader.back")
    );
    back.setAttribute("href", "/quran");

    if (part?.pdfUrl) {
      section.append(createElement(
        document,
        "p",
        "quran-tafsir-provenance",
        translate("quran.tafsir.provenance", {
          source: translate(SOURCE_KEYS[state.sourceId]),
          volume: formatNumber(state.volume),
          part: formatNumber(state.part),
          page: formatNumber(state.page)
        })
      ));
      const readerRoot = createPdfReaderRoot(document, translate);
      section.append(readerRoot);
      const openPdf = createElement(
        document,
        "a",
        "quran-tafsir-pdf-open",
        translate("quran.tafsir.openPdf")
      );
      openPdf.setAttribute("href", part.pdfUrl);
      openPdf.setAttribute("target", "_blank");
      openPdf.setAttribute("rel", "noopener noreferrer");
      section.append(back, openPdf);
      root.replaceChildren(section);

      if (typeof loadPdfReader === "function") {
        Promise.resolve(loadPdfReader(readerRoot))
          .then(async (reader) => {
            if (destroyed) {
              reader.close();
              return;
            }
            pdfReader = reader;
            await reader.open(part.pdfUrl);
            if (!destroyed) reader.setPage(state.page);
          })
          .catch((error) => {
            if (destroyed) return;
            console.error("Tafsir PDF reader could not be initialized.", error);
            const status = readerRoot.querySelector(".pdfjs-status");
            if (status) status.textContent = translate("reader.pdf.error");
          });
      } else {
        readerRoot.hidden = true;
      }
      return;
    }

    const pageControls = createElement(document, "nav", "quran-tafsir-page-controls");
    pageControls.setAttribute("aria-label", translate("quran.tafsir.pageNavigation"));
    const previous = createElement(
      document,
      "button",
      "quran-tafsir-previous",
      translate("quran.tafsir.previous")
    );
    previous.type = "button";
    previous.disabled = state.page <= 1;
    previous.addEventListener("click", () => navigate({ ...state, page: state.page - 1 }));
    const pageLabel = createElement(document, "label", "quran-tafsir-page-label");
    pageLabel.append(document.createTextNode(translate("quran.tafsir.pageLabel")));
    const pageInput = createElement(document, "input", "quran-tafsir-page");
    pageInput.type = "number";
    pageInput.min = "1";
    pageInput.max = String(part?.pageCount ?? 1);
    pageInput.value = String(state.page);
    pageInput.setAttribute("aria-label", translate("quran.tafsir.pageLabel"));
    pageInput.addEventListener("change", () => {
      const pageNumber = Number(pageInput.value);
      if (Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= (part?.pageCount ?? 0)) {
        navigate({ ...state, page: pageNumber });
      }
    });
    pageLabel.append(pageInput);
    const next = createElement(
      document,
      "button",
      "quran-tafsir-next",
      translate("quran.tafsir.next")
    );
    next.type = "button";
    next.disabled = state.page >= (part?.pageCount ?? 0);
    next.addEventListener("click", () => navigate({ ...state, page: state.page + 1 }));
    pageControls.append(previous, pageLabel, next);
    section.append(pageControls);

    if (!part || !page) {
      section.append(createElement(
        document,
        "p",
        "quran-tafsir-status",
        translate("quran.tafsir.pageUnavailable")
      ));
    } else {
      section.append(createElement(
        document,
        "p",
        "quran-tafsir-provenance",
        translate("quran.tafsir.provenance", {
          source: translate(SOURCE_KEYS[state.sourceId]),
          volume: formatNumber(state.volume),
          part: formatNumber(state.part),
          page: formatNumber(state.page)
        })
      ));
      if (page.method === "unavailable") {
        section.append(createElement(
          document,
          "p",
          "quran-tafsir-status",
          translate("quran.tafsir.pageUnavailable")
        ));
      } else {
        const methodKey = page.method === "ocr"
          ? "quran.tafsir.ocr"
          : "quran.tafsir.pdfText";
        section.append(createElement(
          document,
          "p",
          "quran-tafsir-method",
          translate(methodKey)
        ));
        if (page.method === "ocr" && page.confidence < LOW_CONFIDENCE_THRESHOLD) {
          section.append(createElement(
            document,
            "p",
            "quran-tafsir-warning",
            translate("quran.tafsir.lowConfidence", {
              confidence: formatNumber(page.confidence)
            })
          ));
        }
        const text = createElement(document, "div", "quran-tafsir-text", page.text);
        text.setAttribute("lang", "id");
        text.setAttribute("dir", "auto");
        section.append(text);
      }
    }

    section.append(back);
    root.replaceChildren(section);
  }

  async function loadAndRender() {
    const catalog = await data.loadTafsirCatalog(state.sourceId);
    const volume = catalog.volumes.find((entry) => entry.volume === state.volume);
    const part = volume?.parts.find((entry) => entry.part === state.part);
    if (!part) {
      renderPage(catalog, null);
      return;
    }
    if (part.pdfUrl) {
      renderPage(catalog, null);
      return;
    }
    const pageData = await data.loadTafsirPart(state.sourceId, state.volume, state.part);
    renderPage(catalog, pageData);
  }

  const controller = {
    ready: Promise.resolve(),
    destroy() {
      destroyed = true;
      pdfReader?.close();
      pdfReader = null;
    }
  };
  const loading = createElement(document, "section", "quran-tafsir-view");
  loading.setAttribute("role", "status");
  loading.setAttribute("aria-live", "polite");
  loading.append(
    createElement(document, "h1", "quran-tafsir-title", translate("quran.tafsir.title")),
    createElement(document, "p", "quran-tafsir-status", translate("quran.tafsir.loading"))
  );
  root.replaceChildren(loading);
  controller.ready = loadAndRender().catch(() => renderError());
  return controller;
}
