const SOUND_MUTED_KEY = "maktabah-interface-sounds-muted-v1";
const ACTION_SELECTOR = "button:not(:disabled), a[href], summary, select, input[type=checkbox], input[type=radio]";
const CLICK_SELECTOR = "button:not(:disabled), a[href], summary, input[type=checkbox], input[type=radio]";
const COPY = {
  id: ["Efek suara antarmuka aktif", "Efek suara antarmuka dibisukan"],
  tr: ["Arayüz sesleri açık", "Arayüz sesleri kapalı"],
  en: ["Interface sounds on", "Interface sounds muted"],
  ar: ["أصوات الواجهة مفعّلة", "أصوات الواجهة مكتومة"]
};

function getCopy(document, muted) {
  const locale = document.documentElement.lang?.split("-")[0] ?? "id";
  const labels = COPY[locale] ?? COPY.id;
  return labels[Number(muted)];
}

function readMuted(storage) {
  try {
    return storage.getItem(SOUND_MUTED_KEY) === "true";
  } catch (error) {
    console.error("Interface sound preference could not be read.", error);
    return false;
  }
}

export function initializeButtonEffects({ document, window }) {
  const existingRuntime = window.maktabahButtonEffects;
  if (existingRuntime) return existingRuntime;

  let muted = readMuted(window.localStorage);
  let audioContext = null;
  let audioUnavailableReported = false;
  let audioResumeReported = false;
  let toggle = null;
  let renderedToggleState = "";

  function updateToggle() {
    if (!toggle) return;
    const label = getCopy(document, muted);
    // The document-wide MutationObserver below also sees changes we make here,
    // so identical writes must be skipped or the observer would re-enter
    // forever and freeze the page before the first paint.
    const state = `${muted}|${label}`;
    if (renderedToggleState === state) return;
    renderedToggleState = state;
    toggle.setAttribute("aria-label", label);
    toggle.setAttribute("title", label);
    toggle.setAttribute("aria-pressed", String(!muted));
    toggle.innerHTML = muted
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"></path><path d="m17 9 5 6m0-6-5 6"></path></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"></path><path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"></path></svg>';
  }

  function setMuted(nextMuted) {
    muted = nextMuted;
    updateToggle();
    try {
      window.localStorage.setItem(SOUND_MUTED_KEY, String(muted));
    } catch (error) {
      console.error("Interface sound preference could not be saved.", error);
    }
  }

  function mountToggle() {
    const header = document.querySelector(".header-inner") ??
      document.querySelector("#header-bar .header-tools");
    if (!header) return;

    toggle = header.querySelector(".maktabah-sound-toggle");
    if (!toggle) {
      toggle = document.createElement("button");
      toggle.className = "maktabah-sound-toggle";
      toggle.type = "button";
      toggle.addEventListener("click", () => setMuted(!muted));
      renderedToggleState = "";

      const placement = header.querySelector(".theme-toggle") ??
        header.querySelector("#theme-toggle") ??
        header.querySelector(".saved-toggle");
      if (placement) placement.parentNode.insertBefore(toggle, placement);
      else header.append(toggle);
    }
    updateToggle();
  }

  function getAction(target, selector = ACTION_SELECTOR) {
    if (!(target instanceof window.Element)) return null;
    const action = target.closest(selector);
    return action?.getAttribute("aria-disabled") === "true" ? null : action;
  }

  function playSound(kind) {
    if (muted) return;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) {
      if (!audioUnavailableReported) {
        console.error("Interface sounds require Web Audio support.");
        audioUnavailableReported = true;
      }
      return;
    }

    try {
      audioContext ??= new AudioContext();
      if (audioContext.state === "suspended") {
        const resume = audioContext.resume();
        if (resume?.catch) {
          resume.catch((error) => {
            if (error?.name !== "NotAllowedError" && !audioResumeReported) {
              console.error("Interface sound audio could not resume.", error);
              audioResumeReported = true;
            }
          });
        }
      }
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(kind === "hover" ? 560 : 720, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(kind === "hover" ? 0.008 : 0.014, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.06);
    } catch (error) {
      if (!audioResumeReported) {
        console.error("Interface sound could not be played.", error);
        audioResumeReported = true;
      }
    }
  }

  function addRipple(action, event) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    action.classList?.add("maktabah-ripple-host");
    const bounds = action.getBoundingClientRect();
    const diameter = Math.max(bounds.width, bounds.height) * 2;
    const splash = document.createElement("span");
    splash.className = "button-splash";
    splash.setAttribute("aria-hidden", "true");
    splash.style.width = `${diameter}px`;
    splash.style.height = `${diameter}px`;
    splash.style.left = `${event.detail === 0 ? bounds.width / 2 : event.clientX - bounds.left}px`;
    splash.style.top = `${event.detail === 0 ? bounds.height / 2 : event.clientY - bounds.top}px`;
    splash.addEventListener("animationend", () => splash.remove(), { once: true });
    action.append(splash);
    window.setTimeout(() => splash.remove(), 650);
  }

  function handleClick(event) {
    const action = getAction(event.target, CLICK_SELECTOR);
    if (!action) return;
    addRipple(action, event);
    playSound("click");
  }

  function handlePointerOver(event) {
    if (event.pointerType !== "mouse") return;
    const action = getAction(event.target);
    if (!action || getAction(event.relatedTarget) === action) return;
    playSound("hover");
  }

  function handleChange(event) {
    if (getAction(event.target, "select")) playSound("click");
    if (event.target?.id === "locale-select") updateToggle();
  }

  function handleStorage(event) {
    if (event.key !== SOUND_MUTED_KEY) return;
    muted = event.newValue === "true";
    updateToggle();
  }

  document.addEventListener("click", handleClick);
  document.addEventListener("pointerover", handlePointerOver);
  document.addEventListener("change", handleChange);
  window.addEventListener("storage", handleStorage);

  // Only re-mount when the toggle itself is missing or was removed from the
  // document; otherwise every unrelated DOM change would rewrite the button.
  const treeObserver = new window.MutationObserver(() => {
    if (toggle?.isConnected) return;
    mountToggle();
  });
  treeObserver.observe(document.documentElement, { childList: true, subtree: true });
  const languageObserver = new window.MutationObserver(updateToggle);
  languageObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"]
  });
  mountToggle();

  const runtime = {
    destroy() {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("pointerover", handlePointerOver);
      document.removeEventListener("change", handleChange);
      window.removeEventListener("storage", handleStorage);
      treeObserver.disconnect();
      languageObserver.disconnect();
      delete window.maktabahButtonEffects;
    }
  };
  window.maktabahButtonEffects = runtime;
  return runtime;
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  initializeButtonEffects({ document, window });
}
