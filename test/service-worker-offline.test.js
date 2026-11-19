import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("offline shell cache advances for updated local assets", async () => {
  const serviceWorker = await readFile(
    new URL("../public/service-worker.js", import.meta.url),
    "utf8"
  );
  assert.match(serviceWorker, /const CACHE_NAME = "maktabah-shell-v7"/u);
  for (const asset of ["/brand/loading-screen.css", "/icons/icon-512.png", "/icons/maskable-192.png"]) {
    assert.ok(serviceWorker.includes(`"${asset}"`), `${asset} is missing from the offline shell`);
  }
});

test("offline shell precaches catalog data assets referenced by its JavaScript", async () => {
  const serviceWorker = await readFile(
    new URL("../public/service-worker.js", import.meta.url),
    "utf8"
  );
  const listeners = new Map();
  const cached = new Map();
  const fetched = [];
  let installPromise;
  const cache = {
    async put(key, response) {
      cached.set(typeof key === "string" ? key : key.url, response);
    },
    async match(key) {
      return cached.get(typeof key === "string" ? key : key.url) ?? null;
    }
  };

  vm.runInNewContext(serviceWorker, {
    URL,
    Response,
    Headers,
    fetch: async (path) => {
      fetched.push(path);
      if (path === "/assets/catalog.js") {
        return new Response('const books="/assets/books.json"; const local="/assets/local.json";');
      }
      if (path === "/assets/app.css") return new Response("styles");
      return new Response('<script src="/assets/catalog.js"></script><link href="/assets/app.css">');
    },
    caches: {
      async open() {
        return cache;
      },
      async keys() {
        return [];
      }
    },
    self: {
      location: { origin: "https://library.example" },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => {}
    }
  });

  listeners.get("install")({
    waitUntil(promise) {
      installPromise = promise;
    }
  });
  await installPromise;

  assert.ok(fetched.includes("/assets/books.json"));
  assert.ok(fetched.includes("/assets/local.json"));
  assert.ok(cached.has("/assets/books.json"));
  assert.ok(cached.has("/assets/local.json"));
});

test("offline shell precaches Mutaalaa and its local runtime assets", async () => {
  const serviceWorker = await readFile(
    new URL("../public/service-worker.js", import.meta.url),
    "utf8"
  );
  const listeners = new Map();
  const fetched = [];
  const cached = new Map();
  let installPromise;
  const cache = {
    async put(key, response) {
      cached.set(typeof key === "string" ? key : key.url, response);
    }
  };

  vm.runInNewContext(serviceWorker, {
    URL,
    Response,
    Headers,
    fetch: async (path) => {
      fetched.push(path);
      if (path === "/mutaalaa.html") {
        return new Response(
          '<script src="/mutaalaa-assets/dersiam.js"></script><link href="/mutaalaa-assets/dersiam.css"><link href="/mutaalaa-assets/maktabah-link.css">'
        );
      }
      if (path === "/mutaalaa-assets/dersiam.js") return new Response("study app");
      if (path === "/mutaalaa-assets/dersiam.css") return new Response("study styles");
      if (path === "/mutaalaa-assets/maktabah-link.css") return new Response("catalog menu styles");
      return new Response("<!doctype html>");
    },
    caches: {
      async open() {
        return cache;
      },
      async keys() {
        return [];
      }
    },
    self: {
      location: { origin: "https://library.example" },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => {}
    }
  });

  listeners.get("install")({
    waitUntil(promise) {
      installPromise = promise;
    }
  });
  await installPromise;

  for (const path of [
    "/mutaalaa.html",
    "/mutaalaa-assets/dersiam.js",
    "/mutaalaa-assets/dersiam.css",
    "/mutaalaa-assets/maktabah-link.css"
  ]) {
    assert.ok(fetched.includes(path), `${path} was not fetched during install`);
    assert.ok(cached.has(path), `${path} was not cached during install`);
  }
});

test("offline module requests match cached assets despite Vary: Origin", async () => {
  const serviceWorker = await readFile(
    new URL("../public/service-worker.js", import.meta.url),
    "utf8"
  );
  const listeners = new Map();
  const cachedAsset = new Response("cached module", {
    headers: {
      "content-type": "text/javascript",
      vary: "Origin"
    }
  });
  let responsePromise;

  vm.runInNewContext(serviceWorker, {
    URL,
    Response,
    Headers,
    fetch: async () => {
      throw new Error("network unavailable");
    },
    caches: {
      match: async (_request, options = {}) =>
        options.ignoreVary ? cachedAsset.clone() : null
    },
    self: {
      location: { origin: "https://library.example" },
      addEventListener: (type, listener) => listeners.set(type, listener)
    }
  });

  listeners.get("fetch")({
    request: {
      method: "GET",
      mode: "cors",
      destination: "script",
      url: "https://library.example/assets/dersler.js",
      headers: new Headers({ origin: "https://library.example" })
    },
    respondWith: (response) => {
      responsePromise = response;
    }
  });

  assert.equal(await (await responsePromise).text(), "cached module");
});

test("Quran API responses are never served or cached by the service worker", async () => {
  const serviceWorker = await readFile(
    new URL("../public/service-worker.js", import.meta.url),
    "utf8"
  );
  const listeners = new Map();
  let intercepted = false;
  let cached = false;

  vm.runInNewContext(serviceWorker, {
    URL,
    Response,
    Headers,
    fetch: async () => new Response("network"),
    caches: {
      async open() {
        cached = true;
        throw new Error("Quran responses must not enter the offline cache");
      },
      async keys() {
        return [];
      },
      async match() {
        cached = true;
        return null;
      }
    },
    self: {
      location: { origin: "https://library.example" },
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: async () => {}
    }
  });

  listeners.get("fetch")({
    request: {
      method: "GET",
      mode: "cors",
      destination: "",
      url: "https://library.example/api/quran/surah/2?page=1"
    },
    respondWith() {
      intercepted = true;
    }
  });

  assert.equal(intercepted, false);
  assert.equal(cached, false);
  assert.doesNotMatch(serviceWorker, /\/api\/quran/u);
});
