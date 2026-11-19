import {
  KITAP_MEDIA_BASE_URL,
  KITAP_THIRD_MEDIA_BASE_URL
} from "./mediaConfig.js";
import {
  getMektubatPdfUrl,
  mektubatKirkManaVolumes
} from "./mektubatKirkMana.js";

function getSecureBaseUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function getCatalogSource(book, baseUrl) {
  if (
    !book?.id ||
    book.format !== "pdf" ||
    typeof book.mediaKey !== "string" ||
    !/^kumpulan-kitab\/[a-f0-9]{20}\.pdf$/i.test(book.mediaKey)
  ) {
    return null;
  }

  const expectedUrl = new URL(book.mediaKey, `${baseUrl.origin}/`).href;
  if (book.previewUrl !== expectedUrl || book.sourceUrl !== expectedUrl) return null;

  return {
    id: book.id,
    title: book.title,
    fileName: book.fileName,
    sizeBytes: book.bytes,
    url: expectedUrl
  };
}

export function getOfflinePdfSources(
  books = [],
  {
    catalogMediaBaseUrl = KITAP_THIRD_MEDIA_BASE_URL,
    mektubatMediaBaseUrl = KITAP_MEDIA_BASE_URL
  } = {}
) {
  const catalogBaseUrl = getSecureBaseUrl(catalogMediaBaseUrl);
  const sources = catalogBaseUrl
    ? books.map((book) => getCatalogSource(book, catalogBaseUrl)).filter(Boolean)
    : [];
  const mektubatBaseUrl = getSecureBaseUrl(mektubatMediaBaseUrl);

  if (mektubatBaseUrl) {
    for (const volume of mektubatKirkManaVolumes) {
      for (const file of volume.files) {
        const url = getMektubatPdfUrl(file.key, mektubatBaseUrl.href);
        if (!url) continue;

        sources.push({
          id: `mektubat:${file.key}`,
          title: file.name,
          fileName: file.name,
          sizeBytes: file.size,
          url
        });
      }
    }
  }

  return sources;
}

export function createOfflinePdfSources({
  books = [],
  catalogMediaBaseUrl = KITAP_THIRD_MEDIA_BASE_URL,
  mektubatMediaBaseUrl = KITAP_MEDIA_BASE_URL
} = {}) {
  return getOfflinePdfSources(books, {
    catalogMediaBaseUrl,
    mektubatMediaBaseUrl
  });
}
