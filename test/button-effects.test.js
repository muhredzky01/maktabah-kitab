import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const effectsUrl = new URL("../public/maktabah-assets/button-effects.js", import.meta.url);

async function loadEffects() {
  try {
    return await import(effectsUrl.href);
  } catch (error) {
    if (error.code === "ERR_MODULE_NOT_FOUND") return null;
    throw error;
  }
}

class TestElement {
  constructor(document, className = "", action = false) {
    this.ownerDocument = document;
    this.className = className;
    this.isAction = action;
    this.attributes = {};
    this.children = [];
    this.listeners = {};
    this.style = {};
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  addEventListener(type, handler) {
    this.listeners[type] = handler;
  }

  append(child) {
    this.children.push(child);
  }

  insertBefore(child, reference) {
    const index = this.children.indexOf(reference);
    this.children.splice(index < 0 ? this.children.length : index, 0, child);
  }

  getBoundingClientRect() {
    return { width: 48, height: 44, left: 0, top: 0 };
  }

  remove() {
    this.ownerDocument.removed += 1;
  }

  querySelector(selector) {
    const className = selector.slice(1);
    return this.children.find((child) =>
      child.className?.split(/\s+/u).includes(className)
    ) ?? null;
  }

  closest(selector) {
    if (selector === ".maktabah-sound-toggle" &&
        this.className.split(/\s+/u).includes("maktabah-sound-toggle")) {
      return this;
    }
    return this.isAction ? this : null;
  }

  dispatch(type, options = {}) {
    const event = { type, target: this, detail: 1, ...options };
    this.listeners[type]?.(event);
    for (const listener of this.ownerDocument.listeners[type] ?? []) listener(event);
  }
}

function createHarness(storage) {
  const document = {
    listeners: {},
    documentElement: { lang: "id" },
    createElement(tagName) {
      return new TestElement(document, tagName === "button" ? "" : tagName);
    },
    querySelector(selector) {
      if (selector === ".header-inner") return header;
      if (selector === "#header-bar .header-tools") return null;
      if (selector === ".maktabah-sound-toggle") {
        return header.querySelector(".maktabah-sound-toggle");
      }
      return null;
    },
    addEventListener(type, handler) {
      (this.listeners[type] ??= []).push(handler);
    }
  };
  const themeToggle = new TestElement(document, "theme-toggle");
  const header = new TestElement(document, "header-inner");
  header.append(themeToggle);
  const sounds = { oscillators: 0 };

  class AudioContext {
    constructor() {
      this.currentTime = 0;
      this.destination = {};
    }

    createOscillator() {
      sounds.oscillators += 1;
      return {
        frequency: { setValueAtTime() {} },
        connect() {},
        start() {},
        stop() {}
      };
    }

    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {}
        },
        connect() {}
      };
    }
  }

  class MutationObserver {
    observe() {}
    disconnect() {}
  }

  const window = {
    listeners: {},
    Element: TestElement,
    AudioContext,
    MutationObserver,
    localStorage: storage,
    matchMedia: () => ({ matches: false }),
    setTimeout() {},
    addEventListener(type, handler) {
      (this.listeners[type] ??= []).push(handler);
    },
    removeEventListener() {}
  };
  document.removeEventListener = () => {};
  return { document, window, header, sounds };
}

function createStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

test("catalog page shells load the shared interaction effects", async () => {
  const paths = [
    "../index.html",
    "../dersler.html",
    "../public/mutaalaa.html"
  ];
  const shells = await Promise.all(paths.map((path) =>
    readFile(new URL(path, import.meta.url), "utf8")
  ));

  for (const html of shells) {
    assert.ok(html.includes("maktabah-assets/button-effects.css"), "shared styles are missing");
    assert.ok(html.includes("maktabah-assets/button-effects.js"), "shared script is missing");
  }
});

test("catalog entrypoints do not load the legacy duplicate ripple handler", async () => {
  const paths = ["../src/main.js", "../src/dersler.js"];
  const entrypoints = await Promise.all(paths.map((path) =>
    readFile(new URL(path, import.meta.url), "utf8")
  ));

  for (const source of entrypoints) {
    assert.ok(!source.includes('import "./buttonSplash.js"'));
  }
});

test("interface sound starts enabled and mute preference is shared across pages", async () => {
  const effects = await loadEffects();
  assert.ok(effects?.initializeButtonEffects, "shared interaction effects should be available");
  const storage = createStorage();
  const first = createHarness(storage);

  effects.initializeButtonEffects(first);

  const firstToggle = first.header.querySelector(".maktabah-sound-toggle");
  assert.ok(firstToggle);
  assert.equal(firstToggle.getAttribute("aria-pressed"), "true");
  firstToggle.dispatch("click");
  assert.equal(firstToggle.getAttribute("aria-pressed"), "false");
  assert.ok([...storage.values.values()].includes("true"));

  const second = createHarness(storage);
  effects.initializeButtonEffects(second);
  assert.equal(
    second.header.querySelector(".maktabah-sound-toggle").getAttribute("aria-pressed"),
    "false"
  );
});

test("shared effects play sounds for actions and hover, but not while muted", async () => {
  const effects = await loadEffects();
  assert.ok(effects?.initializeButtonEffects, "shared interaction effects should be available");
  const storage = createStorage();
  const harness = createHarness(storage);
  effects.initializeButtonEffects(harness);

  const action = new TestElement(harness.document, "action", true);
  action.dispatch("click");
  assert.equal(harness.sounds.oscillators, 1);
  action.dispatch("pointerover", { pointerType: "mouse", relatedTarget: null });
  assert.equal(harness.sounds.oscillators, 2);

  harness.header.querySelector(".maktabah-sound-toggle").dispatch("click");
  action.dispatch("click");
  action.dispatch("pointerover", { pointerType: "mouse", relatedTarget: null });
  assert.equal(harness.sounds.oscillators, 2);
});
