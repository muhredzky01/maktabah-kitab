const CACHE_NAME = "maktabah-shell-v7";
const CORE_PATHS = [
  "/", "/index.html", "/dersler.html", "/mutaalaa.html", "/manifest.webmanifest",
  "/brand/loading-screen.css", "/favicon.ico", "/favicon-16.png", "/favicon-32.png",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png",
  "/icons/maskable-192.png", "/icons/maskable-512.png"
];

function cacheSafeResponse(response) {
  const headers = new Headers(response.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function findAssets(html) {
  const paths = new Set();
  const pattern = /(?:src|href)=["'](\/(?:assets|mutaalaa-assets)\/[^"']+)["']/g;
  let match;

  while ((match = pattern.exec(html))) paths.add(match[1]);
  return [...paths];
}

function findDataAssets(script) {
  const paths = new Set();
  const pattern = /["'](\/assets\/[^"']+\.json)["']/g;
  let match;

  while ((match = pattern.exec(script))) paths.add(match[1]);
  return [...paths];
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const pages = await Promise.all(CORE_PATHS.map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Halaman offline gagal disimpan: ${path}`);
      await cache.put(path, cacheSafeResponse(response.clone()));
      return response.text();
    }));
    const assets = [...new Set(pages.flatMap(findAssets))];
    const scripts = await Promise.all(assets.map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Aset offline gagal disimpan: ${path}`);
      const script = path.endsWith(".js") ? await response.clone().text() : "";
      await cache.put(path, cacheSafeResponse(response));
      return script;
    }));
    const dataAssets = [...new Set(scripts.flatMap(findDataAssets))];
    await Promise.all(dataAssets.map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Data katalog offline gagal disimpan: ${path}`);
      await cache.put(path, cacheSafeResponse(response));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames
        .filter((name) => name.startsWith("maktabah-shell-") && name !== CACHE_NAME)
        .map((name) => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, cacheSafeResponse(response.clone()));
        }
        return response;
      } catch {
        return (await caches.match(request)) ||
          (await caches.match("/dersler.html")) ||
          new Response("Halaman belum tersedia secara offline.", { status: 503 });
      }
    })());
    return;
  }

  if (
    !url.pathname.startsWith("/assets/") &&
    !["script", "style", "font", "image"].includes(request.destination)
  ) {
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreVary: true });
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, cacheSafeResponse(response.clone()));
    }
    return response;
  })());
});
