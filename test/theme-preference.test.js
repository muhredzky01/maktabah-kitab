import assert from "node:assert/strict";
import test from "node:test";
import { createThemePreferenceStore } from "../src/themePreference.js";

function createStorage(initialValue = null) {
  let value = initialValue;
  return {
    getItem(key) {
      assert.equal(key, "maktabah-theme-v1");
      return value;
    },
    setItem(key, nextValue) {
      assert.equal(key, "maktabah-theme-v1");
      value = nextValue;
    }
  };
}

test("theme preference defaults to light and persists valid choices", () => {
  const store = createThemePreferenceStore({ storage: createStorage() });
  assert.equal(store.get(), "light");
  store.set("dark");
  assert.equal(store.get(), "dark");
});

test("invalid saved themes fall back to light and invalid choices are rejected", () => {
  const store = createThemePreferenceStore({ storage: createStorage("sepia") });
  assert.equal(store.get(), "light");
  assert.throws(() => store.set("sepia"), /Tema tidak valid/u);
});

test("theme preference storage failures are reported", () => {
  const readFailure = createThemePreferenceStore({
    storage: {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {}
    }
  });
  assert.throws(() => readFailure.get(), /Preferensi tema.*dibaca/u);

  const writeFailure = createThemePreferenceStore({
    storage: {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error("blocked");
      }
    }
  });
  assert.throws(() => writeFailure.set("dark"), /Preferensi tema.*disimpan/u);
});
