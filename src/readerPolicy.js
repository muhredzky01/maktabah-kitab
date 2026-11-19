export function shouldUsePdfJsReader(book) {
  return typeof book?.mediaKey === "string" && book.mediaKey.startsWith("kumpulan-kitab/");
}
