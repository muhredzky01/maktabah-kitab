const actionSelector = [
  "button:not(:disabled)",
  ".hero-link",
  ".lesson-link:not(.is-unavailable)",
  ".reader-file-link"
].join(", ");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

document.addEventListener("click", (event) => {
  if (reducedMotion.matches || !(event.target instanceof Element)) return;

  const action = event.target.closest(actionSelector);
  if (!action || action.getAttribute("aria-disabled") === "true") return;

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
});
