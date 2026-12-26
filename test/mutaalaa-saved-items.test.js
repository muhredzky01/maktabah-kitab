import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

test("Mutaalaa bridge saves a kitab and opens it from its saved-item hash", async () => {
  const bridge = await readFile(
    new URL("../public/mutaalaa-assets/maktabah-link.js", import.meta.url),
    "utf8"
  );
  const observers = [];
  const values = new Map();
  values.set(
    "maktabah-saved-items-v1",
    JSON.stringify({
      version: 1,
      items: [{ type: "book", id: "book-1", savedAt: 1 }]
    })
  );
  const card = createNode("article");
  card.className = "book-card neu-card-interactive";
  card.setAttribute("data-book-id", "quduri");
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  card.setAttribute("aria-label", "Muhtasarü'l-Kudûrî");
  const cardBody = createNode("span");
  const bookTitle = createNode("h3");
  bookTitle.className = "book-title";
  bookTitle.textContent = "Muhtasarü'l-Kudûrî";
  const startButton = createNode("button");
  startButton.className = "neu-button-primary";
  startButton.click = () => {
    startButton.clicked = true;
  };
  card.append(cardBody, bookTitle, startButton);
  const cards = [card];
  const grid = createNode("div");
  grid.append(card);
  const headerTools = createNode("div");
  const documentListeners = new Map();
  const document = {
    documentElement: { lang: "tr" },
    addEventListener(type, handler, options) {
      documentListeners.set(type, { handler, options });
    },
    querySelector(selector) {
      if (selector === "#header-bar .header-tools") return headerTools;
      if (selector === '.book-card[data-book-id="quduri"]') return card;
      return null;
    },
    querySelectorAll(selector) {
      return selector === ".book-card[data-book-id]" ? cards : [];
    },
    createElement: createNode
  };
  class MutationObserver {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }

    observe() {}
  }
  const window = {
    location: { hash: "", pathname: "/mutaalaa.html", search: "" },
    history: {
      replaceState(_state, _title, url) {
        window.location.hash = new URL(url, "https://example.test").hash;
      }
    },
    localStorage: {
      getItem(key) {
        return values.get(key) ?? null;
      },
      setItem(key, value) {
        values.set(key, String(value));
      }
    }
  };

  vm.runInNewContext(bridge, {
    document,
    WeakSet,
    MutationObserver,
    URL,
    URLSearchParams,
    window,
    console
  });

  assert.equal(card.attributes.role, undefined);
  assert.equal(card.attributes.tabindex, undefined);
  assert.equal(card.attributes["aria-label"], undefined);
  assert.equal(card.classList.contains("neu-card-interactive"), false);
  const clickGuard = documentListeners.get("click");
  assert.equal(clickGuard.options, true);
  const backgroundClick = {
    target: cardBody,
    stopped: false,
    stopPropagation() {
      this.stopped = true;
    }
  };
  clickGuard.handler(backgroundClick);
  assert.equal(backgroundClick.stopped, true);
  const actionClick = {
    target: startButton,
    stopped: false,
    stopPropagation() {
      this.stopped = true;
    }
  };
  clickGuard.handler(actionClick);
  assert.equal(actionClick.stopped, false);
  const enterKey = {
    key: "Enter",
    stopped: false,
    stopPropagation() {
      this.stopped = true;
    }
  };
  startButton.listeners.keydown(enterKey);
  assert.equal(enterKey.stopped, true);

  const saveButton = findNode(grid, "maktabah-saved-book-toggle");
  assert.ok(saveButton, "expected a save control on the Quduri book card");
  assert.equal(saveButton.textContent, "Kaydet");
  assert.match(saveButton.attributes["aria-label"], /Kaydet/u);
  saveButton.listeners.click({ stopPropagation() {} });
  assert.equal(saveButton.textContent, "Kaydedildi");
  const savedState = JSON.parse(values.get("maktabah-saved-items-v1"));
  assert.equal(savedState.version, 1);
  assert.deepEqual(
    savedState.items.map(({ type, id }) => ({ type, id })),
    [
      { type: "book", id: "book-1" },
      { type: "belajar-book", id: "quduri" }
    ]
  );
  assert.ok(Number.isFinite(savedState.items[1].savedAt));

  window.location.hash = "#quduri";
  observers[0].callback();
  assert.equal(startButton.clicked, true);
  assert.equal(window.location.hash, "");
});

function createNode(tagName) {
  const node = {
    tagName: tagName.toUpperCase(),
    children: [],
    attributes: {},
    listeners: {},
    dataset: {},
    classList: {
      contains(className) {
        return this.owner.className?.split(/\s+/u).includes(className) ?? false;
      },
      remove(className) {
        this.owner.className = (this.owner.className || "")
          .split(/\s+/u)
          .filter((value) => value && value !== className)
          .join(" ");
      },
      owner: null
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    removeAttribute(name) {
      delete this.attributes[name];
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    append(...nodes) {
      for (const node of nodes) {
        node.parentElement?.removeChild(node);
      }
      this.children.push(...nodes);
      for (const node of nodes) node.parentElement = this;
    },
    insertBefore(node, reference) {
      const index = this.children.indexOf(reference);
      if (index < 0) throw new Error("Reference node missing.");
      node.parentElement?.removeChild(node);
      this.children.splice(index, 0, node);
      node.parentElement = this;
    },
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index >= 0) this.children.splice(index, 1);
      node.parentElement = null;
    },
    prepend(node) {
      this.children.unshift(node);
      node.parentElement = this;
    },
    addEventListener(type, handler) {
      this.listeners[type] = handler;
    },
    querySelector(selector) {
      const className = selector.slice(1);
      return findNode(this, className);
    },
    closest(selector) {
      if (selector === ".book-card[data-book-id]") {
        if (this.classList.contains("book-card")) return this;
        return this.parentElement?.closest(selector) ?? null;
      }
      if (selector === "button, a, input, select, textarea") {
        if (["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA"].includes(this.tagName)) return this;
        return this.parentElement?.closest(selector) ?? null;
      }
      return null;
    }
  };
  node.classList.owner = node;
  return node;
}

function findNode(node, className) {
  for (const child of node.children) {
    if (child.className?.split(/\s+/u).includes(className)) return child;
    const nested = findNode(child, className);
    if (nested) return nested;
  }
  return null;
}
