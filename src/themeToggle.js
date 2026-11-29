import { createThemePreferenceStore } from "./themePreference.js";

export function bindThemeToggle(options) {
  const {
    button,
    translate,
    notify,
    root = globalThis.document?.documentElement,
    themeColorMeta = globalThis.document?.querySelector('meta[name="theme-color"]'),
    onStorageError = (error) => console.error("Preferensi tema lokal tidak tersedia.", error)
  } = options;

  if (!button || typeof button.addEventListener !== "function" || !root?.dataset) {
    throw new TypeError("Elemen kontrol tema tidak tersedia.");
  }
  if (typeof translate !== "function" || typeof notify !== "function") {
    throw new TypeError("Fungsi teks dan notifikasi tema harus tersedia.");
  }

  let preferenceStore = null;
  let theme = "light";
  try {
    const storeOptions = Object.hasOwn(options, "storage")
      ? { storage: options.storage }
      : {};
    preferenceStore = createThemePreferenceStore(storeOptions);
    theme = preferenceStore.get();
  } catch (error) {
    onStorageError(error);
    notify(translate("theme.storageWarning"));
  }

  function refreshLabel() {
    const action = translate(theme === "dark" ? "theme.action.light" : "theme.action.dark");
    button.setAttribute("aria-label", action);
    button.setAttribute("aria-pressed", String(theme === "dark"));
    button.title = action;
  }

  function applyTheme() {
    root.dataset.theme = theme;
    if (button.dataset) button.dataset.theme = theme;
    if (themeColorMeta) {
      themeColorMeta.content = theme === "dark" ? "#111611" : "#F7FBF4";
    }
    refreshLabel();
  }

  button.addEventListener("click", () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    try {
      if (!preferenceStore) throw new Error("Penyimpanan preferensi tema tidak tersedia.");
      preferenceStore.set(nextTheme);
    } catch (error) {
      onStorageError(error);
      notify(translate("theme.storageWarning"));
    }
    theme = nextTheme;
    applyTheme();
  });

  applyTheme();
  return {
    getTheme: () => theme,
    refreshLabel
  };
}
