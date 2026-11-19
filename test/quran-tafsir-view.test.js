import assert from "node:assert/strict";
import test from "node:test";
import { mountQuranTafsir } from "../src/quran/tafsirView.js";

function createDocument() {
  const document = {
    createElement(tagName) {
      const listeners = {};
      return {
        tagName,
        className: "",
        attributes: {},
        children: [],
        dataset: {},
        disabled: false,
        value: "",
        textContent: "",
        ownerDocument: document,
        setAttribute(name, value) {
          this.attributes[name] = value;
        },
        getAttribute(name) {
          return this.attributes[name] ?? null;
        },
        append(...nodes) {
          this.children.push(...nodes);
        },
        replaceChildren(...nodes) {
          this.children = nodes;
        },
        addEventListener(type, handler) {
          listeners[type] = handler;
        }
      };
    },
    createTextNode(text) {
      return { tagName: "#text", textContent: text };
    }
  };
  return document;
}

function findByClass(root, className) {
  if (root.className?.split(/\s+/u).includes(className)) return root;
  for (const child of root.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

test("showsTheSelectedTabariPdfWithoutLoadingOcrPages", async () => {
  const document = createDocument();
  const root = document.createElement("main");
  const pdfUrl = "/data/quran/v1/tafsir/tabari/v3.pdf";
  let pageLoads = 0;
  let openedUrl = null;
  let selectedPage = null;
  let readerClosed = false;
  let readerRoot = null;
  const view = mountQuranTafsir({
    root,
    data: {
      async loadTafsirCatalog() {
        return {
          sourceId: "tabari",
          volumes: [{
            volume: 3,
            parts: [{ part: 1, pdfUrl }]
          }]
        };
      },
      async loadTafsirPart() {
        pageLoads += 1;
        throw new Error("Tabari PDF must not load OCR page data.");
      }
    },
    state: { sourceId: "tabari", volume: 3, part: 1, page: 5 },
    async loadPdfReader(pdfRoot) {
      readerRoot = pdfRoot;
      return {
        async open(url) {
          openedUrl = url;
        },
        setPage(page) {
          selectedPage = page;
        },
        close() {
          readerClosed = true;
        }
      };
    }
  });

  await view.ready;

  const openLink = findByClass(root, "quran-tafsir-pdf-open");
  const backLink = findByClass(root, "quran-tafsir-back");
  assert.equal(pageLoads, 0);
  assert.equal(openedUrl, pdfUrl);
  assert.equal(selectedPage, 5);
  assert.ok(findByClass(readerRoot, "pdfjs-page-viewport"));
  assert.ok(findByClass(readerRoot, "pdfjs-pages"));
  assert.equal(openLink?.getAttribute("href"), pdfUrl);
  assert.equal(backLink?.getAttribute("href"), "/quran");
  assert.equal(findByClass(root, "quran-tafsir-page-controls"), null);
  view.destroy();
  assert.equal(readerClosed, true);
});
