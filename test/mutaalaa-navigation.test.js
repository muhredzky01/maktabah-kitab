import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("catalog and Dersler headers link to Mutaalaa", async () => {
  const [catalog, dersler] = await Promise.all([
    readFile(new URL("../src/main.js", import.meta.url), "utf8"),
    readFile(new URL("../dersler.html", import.meta.url), "utf8")
  ]);

  assert.ok(
    /<a href="\/mutaalaa\.html">(?:<svg[\s\S]*?<\/svg>)?\s*<span data-i18n="navigation\.study">[^<]+<\/span>\s*<\/a>/u.test(catalog),
    "catalog header is missing its translated Study link"
  );
  assert.ok(
    /<a href="\/mutaalaa\.html">(?:<svg[\s\S]*?<\/svg>)?\s*<span data-i18n="navigation\.study">[^<]+<\/span>\s*<\/a>/u.test(dersler),
    "Dersler header is missing its translated Study link"
  );
});
