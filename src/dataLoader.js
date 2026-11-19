import catalogUrl from "./books.json?url";
import localKitapCatalogUrl from "./kumpulanKitap.json?url";
import { loadCatalogBooksFromUrls } from "./catalogLoader.js";

export function loadCatalogBooks() {
  return loadCatalogBooksFromUrls({
    catalogUrl,
    localKitapUrl: localKitapCatalogUrl
  });
}
