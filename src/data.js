import catalog from "./books.json" with { type: "json" };
import localKitapCatalog from "./kumpulanKitap.json" with { type: "json" };
import { curateCatalogBooks } from "./catalogTaxonomy.js";

const localBooks = localKitapCatalog.map((book) => {
  const { outline, outlineSource, ...metadata } = book;
  return {
    ...metadata,
    ...(Array.isArray(outline) && outline.length ? { outlineAvailable: true } : {})
  };
});

export const books = [...curateCatalogBooks(catalog), ...localBooks];
