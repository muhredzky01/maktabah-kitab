import { getBookOutline } from "./catalog.js";

export function createBookOutlineLoader(fetchOutline) {
  const requests = new Map();

  return function loadBookOutline(book) {
    if (!book?.outlineAvailable) return Promise.resolve([]);
    if (typeof book.id !== "string" || !book.id) {
      return Promise.reject(new Error("A book ID is required to load its outline."));
    }

    let request = requests.get(book.id);
    if (!request) {
      request = Promise.resolve()
        .then(() => fetchOutline(book.id))
        .then((metadata) => {
          const outline = getBookOutline({ ...book, ...metadata });
          if (!outline.length) throw new Error(`The PDF outline for ${book.id} is invalid.`);
          return outline;
        })
        .catch((error) => {
          requests.delete(book.id);
          throw error;
        });
      requests.set(book.id, request);
    }

    return request;
  };
}
