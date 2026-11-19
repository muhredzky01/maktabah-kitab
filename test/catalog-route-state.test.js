import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCatalogRouteUrl,
  readCatalogRouteState
} from "../src/catalogRouteState.js";

test("route state decodes a query and recognizes only saved=1", () => {
  assert.deepEqual(readCatalogRouteState("?q=ilmu+hadis&saved=1"), {
    query: "ilmu hadis",
    savedOnly: true
  });
  assert.deepEqual(readCatalogRouteState("q=kitab&saved=yes"), {
    query: "kitab",
    savedOnly: false
  });
});

test("route state defaults to an empty query and saved view", () => {
  assert.deepEqual(readCatalogRouteState(""), {
    query: "",
    savedOnly: false
  });
});

test("route URL updates query and saved state while preserving other parameters and hash", () => {
  const location = {
    pathname: "/index.html",
    search: "?lang=tr&saved=1&old=keep",
    hash: "#katalog"
  };
  assert.equal(
    buildCatalogRouteUrl(location, { query: "cilt 1 & doa", savedOnly: false }),
    "/index.html?lang=tr&old=keep&q=cilt+1+%26+doa#katalog"
  );
  assert.equal(
    buildCatalogRouteUrl(location, { query: "", savedOnly: true }),
    "/index.html?lang=tr&old=keep&saved=1#katalog"
  );
});
