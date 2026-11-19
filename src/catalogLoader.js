import { curateCatalogBooks } from "./catalogTaxonomy.js";

async function fetchJson(fetchImpl, url) {
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`Catalog request for ${url} failed with status ${response.status}.`);
  }
  return response.json();
}

export async function loadCatalogBooksFromUrls({
  catalogUrl,
  localKitapUrl,
  fetchImpl = fetch
}) {
  const [catalog, localKitapCatalog] = await Promise.all([
    fetchJson(fetchImpl, catalogUrl),
    fetchJson(fetchImpl, localKitapUrl)
  ]);
  const localBooks = localKitapCatalog.map((book) => {
    const { outline, outlineSource, ...metadata } = book;
    return {
      ...metadata,
      ...(Array.isArray(outline) && outline.length ? { outlineAvailable: true } : {})
    };
  });

  return [...curateCatalogBooks(catalog), ...localBooks];
}
