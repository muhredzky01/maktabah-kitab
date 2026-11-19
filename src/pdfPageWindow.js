export function getPdfRenderPageNumbers(page, pageCount, radius = 2) {
  if (!Number.isSafeInteger(page) || !Number.isSafeInteger(pageCount) ||
      !Number.isSafeInteger(radius) || page < 1 || page > pageCount ||
      pageCount < 1 || radius < 0) {
    return [];
  }

  const firstPage = Math.max(1, page - radius);
  const lastPage = Math.min(pageCount, page + radius);
  return Array.from({ length: lastPage - firstPage + 1 }, (_, index) => firstPage + index);
}

export function getPdfRenderPageWindow(page, pageCount, radius = 2) {
  const pages = getPdfRenderPageNumbers(page, pageCount, radius);
  if (!pages.length) {
    return { first: 0, last: 0, pagesBefore: 0, pagesAfter: 0 };
  }

  const first = pages[0];
  const last = pages[pages.length - 1];
  return {
    first,
    last,
    pagesBefore: first - 1,
    pagesAfter: pageCount - last
  };
}

export function getPdfPageAtScroll(scrollTop, pageHeight, pageGap, pageCount) {
  if (
    !Number.isFinite(scrollTop) ||
    !Number.isFinite(pageHeight) ||
    !Number.isFinite(pageGap) ||
    pageHeight <= 0 ||
    pageGap < 0 ||
    !Number.isSafeInteger(pageCount) ||
    pageCount < 1
  ) {
    return 1;
  }

  const pageStride = pageHeight + pageGap;
  return Math.min(pageCount, Math.floor(Math.max(0, scrollTop) / pageStride) + 1);
}
