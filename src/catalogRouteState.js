export function readCatalogRouteState(search = "") {
  const params = new URLSearchParams(
    typeof search === "string" ? search.replace(/^\?/, "") : ""
  );
  return {
    query: params.get("q") ?? "",
    savedOnly: params.get("saved") === "1"
  };
}

export function buildCatalogRouteUrl(location, state = {}) {
  if (!location || typeof location.pathname !== "string") {
    throw new TypeError("Lokasi katalog tidak valid.");
  }

  const params = new URLSearchParams(location.search ?? "");
  params.delete("q");
  params.delete("saved");
  const query = typeof state.query === "string" ? state.query : "";
  if (query.trim()) params.set("q", query);

  if (state.savedOnly === true) params.set("saved", "1");

  const search = params.toString();
  return `${location.pathname}${search ? `?${search}` : ""}${location.hash ?? ""}`;
}
