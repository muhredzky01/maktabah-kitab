import catalogUrl from "./catalogReference.json?url";
import { loadCatalogBooksFromUrl } from "./catalogLoader.js";

export function loadCatalogBooks() {
  return loadCatalogBooksFromUrl({ catalogUrl });
}
