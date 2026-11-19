export function getPdfDocumentOptions(source) {
  if (typeof source === "string" && source.trim()) {
    return {
      url: source,
      rangeChunkSize: 131072,
      disableAutoFetch: true,
      disableStream: true
    };
  }
  if (source instanceof Uint8Array && source.byteLength) {
    return { data: source };
  }

  throw new TypeError("A non-empty PDF source URL or byte array is required.");
}
