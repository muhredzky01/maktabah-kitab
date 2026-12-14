import assert from "node:assert/strict";
import test from "node:test";
import { initializeButtonEffects } from "../public/maktabah-assets/button-effects.js";

function createFakeEnvironment() {
  const state = {
    htmlWrites: 0,
    observers: [],
    documentHandlers: {},
    animationFrames: [],
    layoutReads: 0,
    appends: 0
  };

  class FakeElement {}

  function createElement(tagName) {
    const element = {
      tagName: tagName.toUpperCase(),
      className: "",
      type: "",
      isConnected: true,
      attributes: {},
      children: [],
      style: {},
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute(name, value) {
        element.attributes[name] = String(value);
      },
      getAttribute(name) {
        return element.attributes[name] ?? null;
      },
      addEventListener() {},
      removeEventListener() {},
      append(child) {
        state.appends += 1;
        element.children.push(child);
      },
      insertBefore(child) {
        element.children.push(child);
        return child;
      },
      querySelector(selector) {
        if (selector === ".maktabah-sound-toggle") {
          return element.children.find(
            (child) => child.className === "maktabah-sound-toggle" && child.isConnected
          ) ?? null;
        }
        return null;
      },
      closest() {
        return null;
      },
      getBoundingClientRect() {
        state.layoutReads += 1;
        return { width: 0, height: 0, left: 0, top: 0 };
      },
      remove() {}
    };
    Object.defineProperty(element, "innerHTML", {
      configurable: true,
      get() {
        return element.html ?? "";
      },
      set(value) {
        element.html = String(value);
        state.htmlWrites += 1;
      }
    });
    return element;
  }

  const header = createElement("div");
  header.className = "header-inner";

  const document = {
    documentElement: { lang: "id" },
    body: createElement("body"),
    querySelector(selector) {
      if (selector === ".header-inner") return header;
      return null;
    },
    querySelectorAll() {
      return [];
    },
    createElement,
    addEventListener(name, handler) {
      state.documentHandlers[name] = handler;
    },
    removeEventListener() {}
  };

  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      state.observers.push(this);
    }

    observe() {}

    disconnect() {}
  }

  const window = {
    localStorage: {
      store: new Map(),
      getItem(key) {
        return this.store.get(key) ?? null;
      },
      setItem(key, value) {
        this.store.set(key, String(value));
      }
    },
    MutationObserver: FakeMutationObserver,
    Element: FakeElement,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame(callback) {
      state.animationFrames.push(callback);
      return state.animationFrames.length;
    },
    setTimeout() {}
  };

  return { document, header, state, window };
}

test("a delegated button click avoids synchronous layout and DOM work", () => {
  const { document, state, window } = createFakeEnvironment();
  window.localStorage.store.set("maktabah-interface-sounds-muted-v1", "true");
  initializeButtonEffects({ document, window });

  const action = new window.Element();
  const layoutReadsBeforeClick = state.layoutReads;
  const appendsBeforeClick = state.appends;
  action.getAttribute = () => null;
  action.closest = () => action;
  action.getBoundingClientRect = () => {
    state.layoutReads += 1;
    return { width: 44, height: 44, left: 0, top: 0 };
  };
  action.append = () => {
    state.appends += 1;
  };

  state.documentHandlers.click({
    target: action,
    detail: 1,
    clientX: 22,
    clientY: 22
  });

  assert.equal(state.layoutReads, layoutReadsBeforeClick);
  assert.equal(state.appends, appendsBeforeClick);
});

test("interface sound toggle does not re-trigger its own document observer", () => {
  const { document, header, state, window } = createFakeEnvironment();

  initializeButtonEffects({ document, window });

  const connectedToggles = () =>
    header.children.filter(
      (child) => child.className === "maktabah-sound-toggle" && child.isConnected
    );
  assert.equal(connectedToggles().length, 1);

  const writesAfterMount = state.htmlWrites;
  assert.equal(writesAfterMount, 1);
  assert.equal(connectedToggles()[0].attributes["aria-pressed"], "true");
  assert.equal(connectedToggles()[0].attributes.title, "Efek suara antarmuka aktif");

  // Every DOM mutation in the page runs this callback. Before the guard it
  // rewrote the button's innerHTML each time, which queued another mutation and
  // froze the renderer before the first paint.
  for (let index = 0; index < 100; index += 1) {
    for (const observer of state.observers) observer.callback([{ type: "childList" }]);
  }
  assert.equal(state.htmlWrites, writesAfterMount);
  assert.equal(connectedToggles().length, 1);
});

test("interface sound toggle remounts after the header replaces it", () => {
  const { document, header, state, window } = createFakeEnvironment();

  initializeButtonEffects({ document, window });
  const first = header.children[0];
  first.isConnected = false;

  for (const observer of state.observers) observer.callback([{ type: "childList" }]);

  const connected = header.children.filter(
    (child) => child.className === "maktabah-sound-toggle" && child.isConnected
  );
  assert.equal(connected.length, 1);
  assert.notEqual(connected[0], first);
  assert.equal(state.htmlWrites, 2);
});
