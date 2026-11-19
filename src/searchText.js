export function normalizeSearchText(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .toLocaleLowerCase("tr")
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i")
    .trim();
}
