import { GlobalWorkerOptions, getDocument } from "pdfjs-dist/build/pdf.mjs";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { getPdfDocumentOptions } from "./pdfDocumentOptions.js";
import {
  getPdfPageAtScroll,
  getPdfRenderPageNumbers,
  getPdfRenderPageWindow
} from "./pdfPageWindow.js";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export function createPdfReader(root, translate) {
  const pageViewport = root.querySelector(".pdfjs-page-viewport");
  const pagesContainer = root.querySelector(".pdfjs-pages");
  const pageInput = root.querySelector(".pdfjs-toolbar input");
  const pageCount = root.querySelector(".pdfjs-page-total-value");
  const status = root.querySelector(".pdfjs-status");
  const zoomOutButton = root.querySelector("[data-pdfjs-zoom-out]");
  const zoomInButton = root.querySelector("[data-pdfjs-zoom-in]");
  let generation = 0;
  let renderGeneration = 0;
  let loadingTask = null;
  let pdfDocument = null;
  let pageObserver = null;
  let activeRenderTask = null;
  let renderQueue = [];
  let queuedPages = new Set();
  let renderedPages = new Map();
  let pagesInRange = new Set();
  let pageElements = [];
  let pageWindowStart = 0;
  let pageWindowEnd = -1;
  let firstPageSize = null;
  let currentPage = 1;
  let windowCenterPage = 1;
  let zoom = 1;
  let queueDrainPromise = null;
  let pageScrollFrame = 0;

  function updateControls() {
    pageInput.max = String(pdfDocument?.numPages ?? 1);
    zoomOutButton.disabled = zoom <= 0.5;
    zoomInButton.disabled = zoom >= 2.5;
  }

  function updatePageStatus(page = currentPage) {
    if (!pdfDocument) return;
    currentPage = page;
    pageInput.value = String(currentPage);
    status.textContent = translate("reader.pdf.page", {
      page: currentPage,
      pages: pdfDocument.numPages
    });
  }

  function refreshLabels() {
    zoomOutButton.setAttribute("aria-label", translate("reader.zoomOut"));
    zoomInButton.setAttribute("aria-label", translate("reader.zoomIn"));
    pageInput.setAttribute("aria-label", translate("reader.page.number"));
    if (pdfDocument) updatePageStatus();
  }

  function setPageShellSize(shell, width, height) {
    shell.style.width = `${width}px`;
    shell.style.aspectRatio = `${width} / ${height}`;
  }

  function makePagePlaceholder() {
    const placeholder = document.createElement("div");
    placeholder.className = "pdfjs-page-placeholder";
    placeholder.setAttribute("aria-hidden", "true");

    return placeholder;
  }

  function makePageShell(pageNumber) {
    const shell = document.createElement("section");
    shell.className = "pdfjs-page";
    shell.dataset.pageNumber = String(pageNumber);
    shell.setAttribute("aria-label", translate("reader.pdf.page", {
      page: pageNumber,
      pages: pdfDocument.numPages
    }));
    shell.append(makePagePlaceholder());
    return shell;
  }

  function renderPageWindow(pageNumber) {
    const { first, last, pagesBefore, pagesAfter } = getPdfRenderPageWindow(
      pageNumber,
      pdfDocument.numPages
    );
    if (!first) return;

    pageObserver?.disconnect();
    if (pageElements.length !== pdfDocument.numPages) {
      pageElements = Array(pdfDocument.numPages).fill(null);
    }
    for (let number = pageWindowStart; number <= pageWindowEnd; number += 1) {
      if (number >= first && number <= last) continue;
      const shell = pageElements[number - 1];
      if (!shell) continue;
      pagesInRange.delete(number);
      queuedPages.delete(number);
      renderQueue = renderQueue.filter((queuedPage) => queuedPage !== number);
      clearRenderedPage(number);
      shell.remove();
      pageElements[number - 1] = null;
    }

    const baseWidth = Math.max(1, pageViewport.clientWidth - 32);
    const fitScale = Math.min(Math.max(baseWidth / firstPageSize.width, 0.1), 1.5);
    const width = firstPageSize.width * fitScale * zoom;
    const height = firstPageSize.height * fitScale * zoom;
    const pageStride = height + 18;
    const visibleShells = [];

    for (let number = first; number <= last; number += 1) {
      let shell = pageElements[number - 1];
      if (!shell) {
        shell = makePageShell(number);
        pageElements[number - 1] = shell;
      }
      setPageShellSize(shell, width, height);
      visibleShells.push(shell);
    }

    const topSpacer = pagesBefore
      ? Object.assign(document.createElement("div"), {
        className: "pdfjs-page-spacer pdfjs-page-spacer-top"
      })
      : null;
    const bottomSpacer = pagesAfter
      ? Object.assign(document.createElement("div"), {
        className: "pdfjs-page-spacer pdfjs-page-spacer-bottom"
      })
      : null;
    if (topSpacer) {
      topSpacer.setAttribute("aria-hidden", "true");
      topSpacer.style.height = `${Math.max(0, pagesBefore * pageStride - 18)}px`;
    }
    if (bottomSpacer) {
      bottomSpacer.setAttribute("aria-hidden", "true");
      bottomSpacer.style.height = `${Math.max(0, pagesAfter * pageStride - 18)}px`;
    }
    pagesContainer.replaceChildren(
      ...(topSpacer ? [topSpacer] : []),
      ...visibleShells,
      ...(bottomSpacer ? [bottomSpacer] : [])
    );
    pageWindowStart = first;
    pageWindowEnd = last;
    windowCenterPage = pageNumber;
  }

  function clearRenderedPage(pageNumber) {
    const canvas = renderedPages.get(pageNumber);
    if (!canvas) return;
    canvas.width = 0;
    canvas.height = 0;
    renderedPages.delete(pageNumber);
    const shell = pageElements[pageNumber - 1];
    if (shell) shell.replaceChildren(makePagePlaceholder());
  }

  function prioritizeQueuedPages() {
    renderQueue.sort((left, right) =>
      Math.abs(left - currentPage) - Math.abs(right - currentPage)
    );
  }

  function enqueuePage(pageNumber) {
    if (!pdfDocument || pageNumber < 1 || pageNumber > pdfDocument.numPages ||
        queuedPages.has(pageNumber) || renderedPages.has(pageNumber)) {
      return;
    }
    queuedPages.add(pageNumber);
    renderQueue.push(pageNumber);
    prioritizeQueuedPages();
    void drainRenderQueue();
  }

  function enqueueNearbyPages(pageNumber) {
    for (const page of getPdfRenderPageNumbers(pageNumber, pdfDocument.numPages)) {
      enqueuePage(page);
    }
  }

  async function renderPage(pageNumber, documentGeneration, pageRenderGeneration) {
    const page = await pdfDocument.getPage(pageNumber);
    if (documentGeneration !== generation || pageRenderGeneration !== renderGeneration) {
      page.cleanup();
      return;
    }
    const shell = pageElements[pageNumber - 1];
    if (!shell) {
      page.cleanup();
      return;
    }

    const baseWidth = Math.max(1, pageViewport.clientWidth - 32);
    const pageSize = page.getViewport({ scale: 1 });
    const fitScale = Math.min(Math.max(baseWidth / pageSize.width, 0.1), 1.5);
    const viewport = page.getViewport({ scale: fitScale * zoom });
    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      window.matchMedia("(max-width: 720px)").matches ? 1.25 : 1.5
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width * pixelRatio);
    canvas.height = Math.floor(viewport.height * pixelRatio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    const context = canvas.getContext("2d", { alpha: false });
    const renderTask = page.render({
      canvasContext: context,
      viewport,
      transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0]
    });
    activeRenderTask = renderTask;
    setPageShellSize(shell, viewport.width, viewport.height);
    try {
      await renderTask.promise;
      if (documentGeneration !== generation || pageRenderGeneration !== renderGeneration ||
          (!pagesInRange.has(pageNumber) && currentPage !== pageNumber)) {
        canvas.width = 0;
        canvas.height = 0;
        return;
      }
      shell.replaceChildren(canvas);
      renderedPages.set(pageNumber, canvas);
    } finally {
      if (activeRenderTask === renderTask) activeRenderTask = null;
      page.cleanup();
    }
  }

  function drainRenderQueue() {
    if (queueDrainPromise) return queueDrainPromise;
    const documentGeneration = generation;
    queueDrainPromise = (async () => {
      try {
        while (renderQueue.length && documentGeneration === generation && pdfDocument) {
          prioritizeQueuedPages();
          const pageNumber = renderQueue.shift();
          if (!queuedPages.delete(pageNumber)) continue;
          if (renderedPages.has(pageNumber)) continue;
          try {
            await renderPage(pageNumber, documentGeneration, renderGeneration);
          } catch (error) {
            if (error?.name !== "RenderingCancelledException" &&
                documentGeneration === generation) {
              console.error(`PDF page ${pageNumber} could not be rendered.`, error);
              status.textContent = translate("reader.pdf.error");
            }
          }
        }
      } finally {
        if (documentGeneration === generation) {
          queueDrainPromise = null;
          if (renderQueue.length && pdfDocument) void drainRenderQueue();
        }
      }
    })();
    return queueDrainPromise;
  }

  function observePages() {
    if (!("IntersectionObserver" in window)) {
      for (const page of getPdfRenderPageNumbers(currentPage, pdfDocument.numPages)) {
        pagesInRange.add(page);
        const shell = pageElements[page - 1];
        if (shell) {
          shell.classList.add("is-nearby");
          enqueuePage(page);
        }
      }
      return;
    }

    pageObserver?.disconnect();
    pageObserver = new IntersectionObserver((entries) => {
      const visiblePages = entries
        .filter((entry) => entry.isIntersecting)
        .sort((left, right) => right.intersectionRatio - left.intersectionRatio);
      for (const entry of visiblePages) {
        const pageNumber = Number(entry.target.dataset.pageNumber);
        pagesInRange.add(pageNumber);
        entry.target.classList.add("is-nearby");
        enqueuePage(pageNumber);
      }
      const viewportRect = pageViewport.getBoundingClientRect();
      const current = visiblePages
        .map((entry) => {
          const rect = entry.boundingClientRect;
          const visibleHeight = Math.max(
            0,
            Math.min(rect.bottom, viewportRect.bottom) - Math.max(rect.top, viewportRect.top)
          );
          return { entry, ratio: visibleHeight / Math.max(1, rect.height) };
        })
        .filter((candidate) => candidate.ratio > 0)
        .sort((left, right) => right.ratio - left.ratio)[0]?.entry;
      if (current) updatePageStatus(Number(current.target.dataset.pageNumber));
      for (const entry of entries) {
        if (entry.isIntersecting) continue;
        const pageNumber = Number(entry.target.dataset.pageNumber);
        pagesInRange.delete(pageNumber);
        entry.target.classList.remove("is-nearby");
        queuedPages.delete(pageNumber);
        renderQueue = renderQueue.filter((queuedPage) => queuedPage !== pageNumber);
        if (pageNumber !== currentPage) clearRenderedPage(pageNumber);
      }
    }, { root: pageViewport, rootMargin: "140% 0px" });
    for (const shell of pageElements) {
      if (shell) pageObserver.observe(shell);
    }
  }

  function setPage(value) {
    const page = Number(value);
    if (!pdfDocument || !Number.isSafeInteger(page) || page < 1 || page > pdfDocument.numPages) {
      pageInput.value = String(currentPage);
      return;
    }
    updatePageStatus(page);
    renderPageWindow(page);
    observePages();
    pageElements[page - 1]?.classList.add("is-nearby");
    pageElements[page - 1]?.scrollIntoView({ block: "start" });
    enqueueNearbyPages(page);
  }

  function updateWindowFromScroll() {
    if (!pdfDocument || pageScrollFrame) return;
    pageScrollFrame = window.requestAnimationFrame(() => {
      pageScrollFrame = 0;
      if (!pdfDocument || !firstPageSize) return;
      const baseWidth = Math.max(1, pageViewport.clientWidth - 32);
      const fitScale = Math.min(Math.max(baseWidth / firstPageSize.width, 0.1), 1.5);
      const pageHeight = firstPageSize.height * fitScale * zoom;
      const page = getPdfPageAtScroll(pageViewport.scrollTop, pageHeight, 18, pdfDocument.numPages);
      if (page === windowCenterPage) return;
      updatePageStatus(page);
      renderPageWindow(page);
      observePages();
      enqueueNearbyPages(page);
    });
  }

  async function open(source) {
    close();
    const requestId = ++generation;
    root.hidden = false;
    pageViewport.scrollTop = 0;
    status.textContent = translate("reader.pdf.loading");
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    if (requestId !== generation) return;
    loadingTask = getDocument({
      ...getPdfDocumentOptions(source),
      wasmUrl: new URL(`${import.meta.env.BASE_URL}pdfjs/wasm/`, document.baseURI).href
    });
    try {
      const document = await loadingTask.promise;
      if (requestId !== generation) return;
      pdfDocument = document;
      currentPage = 1;
      windowCenterPage = 1;
      zoom = 1;
      pageInput.value = "1";
      pageCount.textContent = String(document.numPages);
      const firstPage = await document.getPage(1);
      if (requestId !== generation) return;
      const firstViewport = firstPage.getViewport({ scale: 1 });
      firstPageSize = { width: firstViewport.width, height: firstViewport.height };
      renderPageWindow(1);
      updateControls();
      pagesInRange.add(1);
      await renderPage(1, requestId, renderGeneration);
      if (requestId !== generation) return;
      observePages();
      enqueueNearbyPages(1);
      updatePageStatus(1);
    } catch (error) {
      if (requestId !== generation) return;
      console.error("PDF could not be opened in the in-app reader.", error);
      status.textContent = translate("reader.pdf.error");
    }
  }

  function clearAllRenderedPages() {
    for (const pageNumber of renderedPages.keys()) clearRenderedPage(pageNumber);
    queuedPages.clear();
    renderQueue = [];
    activeRenderTask?.cancel();
    activeRenderTask = null;
  }

  function changeZoom(delta) {
    zoom = Math.min(2.5, Math.max(0.5, zoom + delta));
    updateControls();
    if (!pdfDocument) return;
    renderGeneration += 1;
    clearAllRenderedPages();
    renderPageWindow(currentPage);
    observePages();
    enqueueNearbyPages(currentPage);
  }

  function close() {
    generation += 1;
    renderGeneration += 1;
    if (pageScrollFrame) window.cancelAnimationFrame(pageScrollFrame);
    pageScrollFrame = 0;
    pageObserver?.disconnect();
    pageObserver = null;
    activeRenderTask?.cancel();
    activeRenderTask = null;
    if (loadingTask) {
      loadingTask.destroy().catch((error) => console.warn("PDF reader cleanup failed.", error));
    }
    loadingTask = null;
    pdfDocument = null;
    renderQueue = [];
    queuedPages.clear();
    renderedPages.clear();
    pagesInRange.clear();
    pageElements = [];
    pageWindowStart = 0;
    pageWindowEnd = -1;
    firstPageSize = null;
    currentPage = 1;
    zoom = 1;
    queueDrainPromise = null;
    pagesContainer.replaceChildren();
    pageCount.textContent = "";
    pageInput.value = "1";
    status.textContent = "";
    root.hidden = true;
    updateControls();
  }

  pageInput.addEventListener("change", () => setPage(pageInput.value));
  pageViewport.addEventListener("scroll", updateWindowFromScroll, { passive: true });
  zoomOutButton.addEventListener("click", () => changeZoom(-0.25));
  zoomInButton.addEventListener("click", () => changeZoom(0.25));
  window.addEventListener("resize", () => {
    if (!pdfDocument) return;
    renderGeneration += 1;
    clearAllRenderedPages();
    renderPageWindow(currentPage);
    observePages();
    enqueueNearbyPages(currentPage);
  });
  refreshLabels();
  updateControls();

  return { open, close, setPage, refreshLabels };
}
