export const R2_STORAGE_LIMIT_BYTES = 9_950_000_000;
export const BLOB_STORAGE_LIMIT_BYTES = 950_000_000;

export function mapCourseVideoFiles(course, fileNames) {
  const escapedPrefix = course.filePrefix?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filePattern = new RegExp(
    `^(?:pelajaran\\s*)?${escapedPrefix ? `(?:${escapedPrefix}\\s*)?` : ""}(\\d+)\\.mp4$`,
    "i"
  );
  const parsed = fileNames.map((fileName) => {
    const match = filePattern.exec(fileName);
    return { fileName, number: match ? Number(match[1]) : null };
  });
  const expectedNumbers = new Set(course.lessons.map(({ number }) => number));
  const seen = new Set();
  const duplicates = [];
  const unexpected = [];

  for (const file of parsed) {
    if (file.number === null || !expectedNumbers.has(file.number)) {
      unexpected.push(file.fileName);
    } else if (seen.has(file.number)) {
      duplicates.push(file.fileName);
    } else {
      seen.add(file.number);
    }
  }

  const missing = [...expectedNumbers].filter((number) => !seen.has(number));
  if (missing.length || duplicates.length || unexpected.length || parsed.length !== expectedNumbers.size) {
    throw new Error(
      `${course.title ?? course.id}: file pelajaran tidak sesuai; hilang ${missing.join(", ") || "tidak ada"}, ` +
      `duplikat ${duplicates.join(", ") || "tidak ada"}, tak terduga ${unexpected.join(", ") || "tidak ada"}.`
    );
  }

  const fileNamesByNumber = new Map(parsed.map(({ number, fileName }) => [number, fileName]));
  return course.lessons.map(({ number }) => ({
    number,
    fileName: fileNamesByNumber.get(number)
  }));
}

export function allocateVideoStorage(
  files,
  { existingR2Bytes = 0, existingBlobBytes = 0 } = {}
) {
  if (
    !Array.isArray(files) ||
    !Number.isSafeInteger(existingR2Bytes) ||
    existingR2Bytes < 0 ||
    !Number.isSafeInteger(existingBlobBytes) ||
    existingBlobBytes < 0 ||
    files.some(({ id, bytes }) =>
      typeof id !== "string" || !id || !Number.isSafeInteger(bytes) || bytes <= 0
    )
  ) {
    throw new Error("Daftar video atau ukuran file tidak valid.");
  }

  const totalR2Bytes = files.reduce((total, file) => total + file.bytes, existingR2Bytes);
  if (
    totalR2Bytes <= R2_STORAGE_LIMIT_BYTES &&
    existingBlobBytes <= BLOB_STORAGE_LIMIT_BYTES
  ) {
    return { r2: [...files], blob: [] };
  }

  const blobFiles = [];
  let blobBytes = 0;
  const requiredBlobBytes = totalR2Bytes - R2_STORAGE_LIMIT_BYTES;
  for (const file of [...files].sort((a, b) => a.bytes - b.bytes || a.id.localeCompare(b.id))) {
    if (blobBytes >= requiredBlobBytes) break;
    blobFiles.push(file);
    blobBytes += file.bytes;
  }

  if (existingBlobBytes + blobBytes > BLOB_STORAGE_LIMIT_BYTES) {
    throw new Error("Ukuran koleksi video melebihi kuota penyimpanan gratis gabungan.");
  }

  const blobIds = new Set(blobFiles.map(({ id }) => id));
  return {
    r2: files.filter(({ id }) => !blobIds.has(id)),
    blob: files.filter(({ id }) => blobIds.has(id))
  };
}

export function allocateKitapAccountStorage(
  files,
  { preferredFreeBytes = 0, fallbackFreeBytes = 0 } = {}
) {
  if (
    !Array.isArray(files) ||
    !Number.isSafeInteger(preferredFreeBytes) ||
    preferredFreeBytes < 0 ||
    !Number.isSafeInteger(fallbackFreeBytes) ||
    fallbackFreeBytes < 0 ||
    files.some(({ id, bytes }) =>
      typeof id !== "string" || !id || !Number.isSafeInteger(bytes) || bytes <= 0
    )
  ) {
    throw new Error("Daftar video atau kapasitas akun Cloudflare tidak valid.");
  }

  const preferred = [];
  const fallback = [];
  let preferredBytes = 0;
  let fallbackBytes = 0;

  for (const file of [...files].sort((a, b) => b.bytes - a.bytes || a.id.localeCompare(b.id))) {
    if (file.bytes <= preferredFreeBytes - preferredBytes) {
      preferred.push(file);
      preferredBytes += file.bytes;
    } else if (file.bytes <= fallbackFreeBytes - fallbackBytes) {
      fallback.push(file);
      fallbackBytes += file.bytes;
    } else {
      throw new Error(
        `Kapasitas gratis Cloudflare tidak cukup untuk ${file.id}; ` +
        `perlu ${file.bytes} byte.`
      );
    }
  }

  const inputOrder = new Map(files.map((file, index) => [file.id, index]));
  preferred.sort((a, b) => inputOrder.get(a.id) - inputOrder.get(b.id));
  fallback.sort((a, b) => inputOrder.get(a.id) - inputOrder.get(b.id));
  return { preferred, fallback, preferredBytes, fallbackBytes };
}
