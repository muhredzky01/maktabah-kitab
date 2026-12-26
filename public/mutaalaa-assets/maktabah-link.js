(() => {
  const savedItemsKey = "maktabah-saved-items-v1";
  const kitapIds = new Set(["quduri", "talhis", "kafiye", "menar", "akaid", "maksud"]);
  const preparedStartButtons = new WeakSet();

  document.addEventListener("click", (event) => {
    const target = event.target;
    const card = target?.closest?.(".book-card[data-book-id]");
    if (!card || target.closest?.("button, a, input, select, textarea")) return;
    event.stopPropagation();
  }, true);

  function readSavedItems() {
    const saved = window.localStorage.getItem(savedItemsKey);
    if (saved === null) return [];

    let state;
    try {
      state = JSON.parse(saved);
    } catch (error) {
      throw new Error("Daftar kitab tersimpan tidak dapat dibaca.", { cause: error });
    }
    if (state?.version !== 1 || !Array.isArray(state.items)) {
      throw new Error("Daftar kitab tersimpan memiliki format yang tidak valid.");
    }

    const keys = new Set();
    for (const item of state.items) {
      if (
        !item ||
        typeof item.type !== "string" ||
        typeof item.id !== "string" ||
        !item.id.trim() ||
        !Number.isFinite(item.savedAt)
      ) {
        throw new Error("Daftar kitab tersimpan memiliki format yang tidak valid.");
      }
      const key = `${item.type}\u0000${item.id}`;
      if (keys.has(key)) {
        throw new Error("Daftar kitab tersimpan memiliki duplikat.");
      }
      keys.add(key);
    }
    return state.items;
  }

  function syncSavedBookButton(button, bookId, title) {
    const isSaved = readSavedItems().some(
      (item) => item.type === "belajar-book" && item.id === bookId
    );
    const isTurkish = document.documentElement.lang.startsWith("tr");
    const label = isSaved
      ? isTurkish ? "Kaydedildi" : "Tersimpan"
      : isTurkish ? "Kaydet" : "Simpan";
    const action = isSaved
      ? isTurkish ? "Kaldır" : "Hapus"
      : isTurkish ? "Kaydet" : "Simpan";
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute("aria-pressed", String(isSaved));
    button.setAttribute("aria-label", `${action} kitab tersimpan: ${title}`);
  }

  function addSavedBookControls() {
    for (const card of document.querySelectorAll(".book-card[data-book-id]")) {
      const bookId = card.getAttribute("data-book-id");
      if (!kitapIds.has(bookId) || !card.parentElement) continue;

      card.removeAttribute("role");
      card.removeAttribute("tabindex");
      card.removeAttribute("aria-label");
      card.classList.remove("neu-card-interactive");
      const startButton = card.querySelector(".neu-button-primary");
      if (startButton && !preparedStartButtons.has(startButton)) {
        startButton.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") event.stopPropagation();
        });
        preparedStartButtons.add(startButton);
      }

      let wrapper = card.parentElement;
      if (!wrapper.classList.contains("maktabah-book-card-wrap")) {
        const parent = wrapper;
        wrapper = document.createElement("div");
        wrapper.className = "maktabah-book-card-wrap";
        parent.insertBefore(wrapper, card);
        wrapper.append(card);
      }
      const existingButton = wrapper.querySelector(".maktabah-saved-book-toggle");
      if (existingButton) {
        try {
          syncSavedBookButton(existingButton, bookId, existingButton.dataset.bookTitle);
        } catch (error) {
          console.error(`Status kitab ${bookId} tidak dapat dibaca.`, error);
          existingButton.disabled = true;
          existingButton.setAttribute(
            "aria-label",
            `Penyimpanan kitab ${existingButton.dataset.bookTitle} tidak tersedia`
          );
        }
        continue;
      }

      const title = card.querySelector(".book-title")?.textContent.trim() ||
        card.getAttribute("aria-label") ||
        bookId;
      const button = document.createElement("button");
      button.className = "neu-button maktabah-saved-book-toggle";
      button.type = "button";
      button.dataset.bookTitle = title;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        try {
          const items = readSavedItems();
          const existingIndex = items.findIndex(
            (item) => item.type === "belajar-book" && item.id === bookId
          );
          const nextItems = items.slice();
          if (existingIndex >= 0) nextItems.splice(existingIndex, 1);
          else nextItems.push({ type: "belajar-book", id: bookId, savedAt: Date.now() });
          window.localStorage.setItem(
            savedItemsKey,
            JSON.stringify({ version: 1, items: nextItems })
          );
          syncSavedBookButton(button, bookId, title);
        } catch (error) {
          console.error(`Kitab ${bookId} tidak dapat diperbarui di daftar tersimpan.`, error);
          button.disabled = true;
          button.setAttribute("aria-label", `Penyimpanan kitab ${title} tidak tersedia`);
        }
      });
      button.addEventListener("keydown", (event) => event.stopPropagation());

      try {
        syncSavedBookButton(button, bookId, title);
      } catch (error) {
        console.error(`Status kitab ${bookId} tidak dapat dibaca.`, error);
        button.disabled = true;
        button.setAttribute("aria-label", `Penyimpanan kitab ${title} tidak tersedia`);
      }
      wrapper.append(button);
    }
  }

  function openBookFromHash() {
    const bookId = window.location.hash.slice(1);
    if (!kitapIds.has(bookId)) return;

    const card = document.querySelector(`.book-card[data-book-id="${bookId}"]`);
    if (!card) return;
    const startButton = card.querySelector(".neu-button-primary");
    if (!startButton) return;
    startButton.click();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`
    );
  }

  const insertReturnLink = () => {
    const headerTools = document.querySelector("#header-bar .header-tools");
    if (!headerTools) {
      addSavedBookControls();
      openBookFromHash();
      return;
    }

    if (!headerTools.querySelector(".maktabah-return-link")) {
      const link = document.createElement("a");
      link.href = "/index.html";
      link.className = "neu-button shrink-0 maktabah-return-link";
      link.setAttribute("aria-label", "Maktabah Kitab");
      link.textContent = "Maktabah";
      headerTools.prepend(link);
    }

    if (headerTools.querySelector(".maktabah-catalog-menu")) {
      addSavedBookControls();
      openBookFromHash();
      return;
    }

    const menu = document.createElement("details");
    menu.className = "maktabah-catalog-menu";
    const summary = document.createElement("summary");
    summary.className = "neu-button maktabah-catalog-menu-trigger";
    summary.textContent = "Katalog";
    menu.append(summary);

    const panel = document.createElement("div");
    panel.className = "maktabah-catalog-menu-panel";
    const navigation = document.createElement("nav");
    navigation.className = "maktabah-catalog-links";
    navigation.setAttribute("aria-label", "Navigasi katalog Maktabah");
    for (const [href, label] of [
      ["/index.html", "Katalog kitab"],
      ["/dersler.html", "Katalog Dersler"],
      ["/index.html?saved=1", "Kitab tersimpan"],
      ["/dersler.html?saved=1", "Materi tersimpan"]
    ]) {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = label;
      navigation.append(link);
    }

    const form = document.createElement("form");
    form.className = "maktabah-search-form";
    form.setAttribute("aria-label", "Cari di katalog Maktabah");

    const searchLabel = document.createElement("label");
    searchLabel.htmlFor = "maktabah-search-input";
    searchLabel.textContent = "Cari kitab atau materi";
    const searchInput = document.createElement("input");
    searchInput.id = "maktabah-search-input";
    searchInput.className = "maktabah-search-input";
    searchInput.name = "q";
    searchInput.type = "search";
    searchInput.placeholder = "Ketik judul atau kata kunci…";
    searchInput.autocomplete = "off";

    const targetLabel = document.createElement("label");
    targetLabel.htmlFor = "maktabah-search-target";
    targetLabel.textContent = "Cari di";
    const targetSelect = document.createElement("select");
    targetSelect.id = "maktabah-search-target";
    targetSelect.className = "maktabah-search-target";
    targetSelect.name = "target";
    for (const [value, label] of [
      ["kitab", "Katalog Kitab"],
      ["dersler", "Katalog Dersler"]
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      targetSelect.append(option);
    }

    const submit = document.createElement("button");
    submit.className = "neu-button maktabah-search-submit";
    submit.type = "submit";
    submit.textContent = "Cari";
    form.append(searchLabel, searchInput, targetLabel, targetSelect, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const destination = targetSelect.value === "dersler" ? "/dersler.html" : "/index.html";
      const params = new URLSearchParams();
      const query = searchInput.value.trim();
      if (query) params.set("q", query);
      const search = params.toString();
      window.location.assign(`${destination}${search ? `?${search}` : ""}`);
    });

    panel.append(navigation, form);
    menu.append(panel);
    headerTools.prepend(menu);
    addSavedBookControls();
    openBookFromHash();
  };

  const observer = new MutationObserver(insertReturnLink);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  insertReturnLink();
})();
