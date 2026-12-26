async function fetchJson(fetchImpl, url) {
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`Catalog request for ${url} failed with status ${response.status}.`);
  }
  return response.json();
}

export async function loadCatalogBooksFromUrl({
  catalogUrl,
  fetchImpl = fetch
}) {
  const catalog = await fetchJson(fetchImpl, catalogUrl);
  if (!Array.isArray(catalog)) {
    throw new TypeError("Katalog kitab tidak valid.");
  }
  return catalog;
}
