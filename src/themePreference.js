const THEME_STORAGE_KEY = "maktabah-theme-v1";

export function createThemePreferenceStore(options = {}) {
  let storage;
  try {
    storage = Object.hasOwn(options, "storage")
      ? options.storage
      : globalThis.localStorage;
  } catch (error) {
    throw new Error("Preferensi tema gagal diakses.", { cause: error });
  }

  if (
    !storage ||
    typeof storage.getItem !== "function" ||
    typeof storage.setItem !== "function"
  ) {
    throw new TypeError("Penyimpanan preferensi tema tidak tersedia.");
  }

  return {
    get() {
      let value;
      try {
        value = storage.getItem(THEME_STORAGE_KEY);
      } catch (error) {
        throw new Error("Preferensi tema gagal dibaca.", { cause: error });
      }
      return value === "dark" ? "dark" : "light";
    },
    set(theme) {
      if (theme !== "light" && theme !== "dark") {
        throw new TypeError("Tema tidak valid.");
      }
      try {
        storage.setItem(THEME_STORAGE_KEY, theme);
      } catch (error) {
        throw new Error("Preferensi tema gagal disimpan.", { cause: error });
      }
    }
  };
}
