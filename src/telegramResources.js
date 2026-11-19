import { normalizeSearchText } from "./searchText.js";

const collections = [
  ["Sohbetler", "https://t.me/+Ydgmp_QTw8BjZmU6"],
  ["Kitabet", "https://t.me/+ebh86kEzZgxmZmFi"],
  ["Muhadese", "https://t.me/+o54fG53vAbUwMzRi"],
  ["Mektubat 1-cilt ses kaydı", "https://t.me/+dSHi27xbnvFkMzgy"]
].map(([title, url]) => ({ title, category: title, url }));

collections.push(
  {
    title: "Diğer kitaplar",
    category: "Diğer kitaplar",
    url: "https://t.me/kitaptrkz"
  }
);

export const telegramResources = collections.map((resource, index) => ({
  id: `telegram-${index + 1}`,
  ...resource,
  provider: "telegram",
  kind: "invite-collection",
  contentStatus: "unverified"
}));

export function getTelegramActionLabel(resource) {
  if (resource.title === "Mektubat 1-cilt ses kaydı") return "BUKA DERS";
  return resource.title === "Diğer kitaplar" ? "BUKA KITAP" : "BUKA VİDEO DERS";
}

export function filterTelegramResources(resources, { query = "", category = "" } = {}) {
  const normalizedQuery = normalizeSearchText(query);
  const normalizedCategory = normalizeSearchText(category);

  return resources.filter((resource) => {
    const title = normalizeSearchText(resource.title);
    const resourceCategory = normalizeSearchText(resource.category);
    return (
      (!normalizedQuery || `${title} ${resourceCategory}`.includes(normalizedQuery)) &&
      (!normalizedCategory || resourceCategory === normalizedCategory)
    );
  });
}

export function groupTelegramResources(resources) {
  const groups = new Map();

  for (const resource of resources) {
    if (!groups.has(resource.category)) groups.set(resource.category, []);
    groups.get(resource.category).push(resource);
  }

  return [...groups].map(([category, groupedResources]) => ({
    category,
    resources: groupedResources
  }));
}

export function isSafeTelegramLink(value) {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "t.me" &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      (
        /^\/\+[A-Za-z0-9_-]+$/.test(url.pathname) ||
        /^\/[A-Za-z][A-Za-z0-9_]{4,31}$/.test(url.pathname)
      )
    );
  } catch {
    return false;
  }
}
