import assert from "node:assert/strict";
import test from "node:test";
import { bindThemeToggle } from "../src/themeToggle.js";

function createButton() {
  const attributes = new Map();
  let clickHandler;
  return {
    attributes,
    dataset: {},
    title: "",
    addEventListener(type, handler) {
      assert.equal(type, "click");
      clickHandler = handler;
    },
    setAttribute(name, value) {
      attributes.set(name, value);
    },
    click() {
      clickHandler();
    }
  };
}

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    values
  };
}

test("theme toggle applies and persists a choice and refreshes its translated label", () => {
  const button = createButton();
  const storage = createStorage();
  const root = { dataset: {} };
  const themeColorMeta = { content: "" };
  let locale = "id";
  const controller = bindThemeToggle({
    button,
    storage,
    root,
    themeColorMeta,
    translate: (key) => `${locale}:${key}`,
    notify() {},
    onStorageError(error) {
      throw error;
    }
  });

  assert.equal(controller.getTheme(), "light");
  assert.equal(root.dataset.theme, "light");
  assert.equal(button.attributes.get("aria-pressed"), "false");
  assert.equal(button.attributes.get("aria-label"), "id:theme.action.dark");
  button.click();
  assert.equal(controller.getTheme(), "dark");
  assert.equal(root.dataset.theme, "dark");
  assert.equal(themeColorMeta.content, "#0F1A13");
  assert.equal(button.attributes.get("aria-pressed"), "true");
  assert.equal(button.attributes.get("aria-label"), "id:theme.action.light");
  assert.equal(storage.values.get("maktabah-theme-v1"), "dark");

  locale = "en";
  controller.refreshLabel();
  assert.equal(button.attributes.get("aria-label"), "en:theme.action.light");
});

test("theme toggle remains usable and notifies when preference storage fails", () => {
  const button = createButton();
  const root = { dataset: {} };
  const warnings = [];
  const errors = [];
  const controller = bindThemeToggle({
    button,
    storage: {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error("blocked");
      }
    },
    root,
    translate: (key) => key,
    notify: (message) => warnings.push(message),
    onStorageError: (error) => errors.push(error)
  });

  button.click();
  assert.equal(controller.getTheme(), "dark");
  assert.equal(root.dataset.theme, "dark");
  assert.deepEqual(warnings, ["theme.storageWarning"]);
  assert.equal(errors.length, 1);
});
