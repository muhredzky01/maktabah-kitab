import assert from "node:assert/strict";
import test from "node:test";
import { mountQuranSearch } from "../src/quran/searchView.js";

function createDocument() {
  const document = {
    createElement(tagName) {
      const listeners = {};
      return {
        tagName,
        className: "",
        attributes: {},
        children: [],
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

test("renders local verse matches as safe links without changing source text", () => {
  const document = createDocument();
  const root = document.createElement("main");
  const arabic = "<em>source Arabic</em>";
  const translation = "Translation <script>not executable</script>";

  mountQuranSearch({
    root,
    query: "source",
    status: "ready",
    results: [{ key: "2:255", surah: 2, ayah: 255, arabic, translation }],
    translate: (key) => key
  });

  const link = findByClass(root, "quran-search-result-link");
  assert.equal(findByClass(root, "quran-search-label")?.textContent, "quran.search.contentLabel");
  assert.equal(findByClass(root, "quran-search-input")?.getAttribute("placeholder"), "quran.search.contentPlaceholder");
  assert.equal(link?.getAttribute("href"), "/quran/surah/2/255");
  assert.equal(findByClass(root, "quran-search-result-arabic")?.textContent, arabic);
  assert.equal(findByClass(root, "quran-search-result-translation")?.textContent, translation);
  assert.equal(findByClass(root, "quran-search-message")?.textContent, "quran.search.results");
});
