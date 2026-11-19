import { getDisplayTitle } from "./catalog.js";

export function resolveSavedItemPresentation(item, books = []) {
  if (item.type === "book") {
    const book = books.find((entry) => entry.id === item.id);
    return {
      title: book ? getDisplayTitle(book) : null,
      href: null,
      available: Boolean(book)
    };
  }

  if (item.type === "quran-surah" && /^\d+$/u.test(item.id)) {
    const number = Number(item.id);
    return {
      title: null,
      href: number >= 1 && number <= 114 ? `/quran/surah/${number}` : null,
      available: number >= 1 && number <= 114
    };
  }

  if (item.type === "quran-juz" && /^\d+$/u.test(item.id)) {
    const number = Number(item.id);
    return {
      title: null,
      href: number >= 1 && number <= 30 ? `/quran/juz/${number}` : null,
      available: number >= 1 && number <= 30
    };
  }

  if (
    item.type === "dersler-item" &&
    /^(?:video|pdf|collection):.+$/u.test(item.id)
  ) {
    return { title: null, href: "/dersler.html?saved=1", available: true };
  }

  if (item.type === "belajar-book") {
    return {
      title: null,
      href: `/mutaalaa.html#${encodeURIComponent(item.id)}`,
      available: true
    };
  }

  return { title: null, href: null, available: false };
}
