import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const pageUrl = new URL("../public/mutaalaa.html", import.meta.url);
const scriptUrl = new URL("../public/mutaalaa-assets/dersiam.js", import.meta.url);
const styleUrl = new URL("../public/mutaalaa-assets/dersiam.css", import.meta.url);
const bridgeUrl = new URL("../public/mutaalaa-assets/maktabah-link.js", import.meta.url);
const bridgeStyleUrl = new URL("../public/mutaalaa-assets/maktabah-link.css", import.meta.url);

test("Mutaalaa shell points to local app assets and retains the Dersiam mount point", async () => {
  assert.ok(existsSync(pageUrl), "Mutaalaa shell is missing");
  const html = await readFile(pageUrl, "utf8");

  assert.match(html, /<title>Dersiam · درس عام<\/title>/u);
  assert.match(html, /<div id="app"><\/div>/u);
  assert.match(html, /src="\/mutaalaa-assets\/dersiam\.js"/u);
  assert.match(html, /href="\/mutaalaa-assets\/dersiam\.css"/u);
  assert.match(html, /href="\/mutaalaa-assets\/maktabah-link\.css"/u);
  assert.match(html, /<link rel="icon" type="image\/png" sizes="32x32" href="\/favicon-32\.png"\s*\/>/u);
  assert.doesNotMatch(html, /https:\/\/dersiam\.netlify\.app\/assets\//u);
});

test("Mutaalaa catalog menu stays in the viewport on compact screens", async () => {
  const styles = await readFile(bridgeStyleUrl, "utf8");
  const compactMenuRule = styles.match(
    /@media \(max-width: 680px\)\s*\{\s*\.maktabah-catalog-menu-panel\s*\{([^}]+)\}/u
  );

  assert.ok(compactMenuRule, "compact-screen menu positioning is missing");
  assert.match(compactMenuRule[1], /position:\s*fixed/u);
  assert.match(compactMenuRule[1], /inset-inline-start:\s*12px/u);
  assert.match(compactMenuRule[1], /inset-inline-end:\s*auto/u);
  assert.match(compactMenuRule[1], /width:\s*min\(340px,\s*calc\(100vw\s*-\s*24px\)\)/u);
});

test("saved-book controls retain visible focus and minimum touch size", async () => {
  const styles = await readFile(bridgeStyleUrl, "utf8");
  const button = styles.match(/\.maktabah-saved-book-toggle\s*\{([^}]+)\}/u);

  assert.ok(button, "expected saved-book control styles");
  assert.match(button[1], /min-height:\s*44px/u);
  assert.match(styles, /\.maktabah-saved-book-toggle:focus-visible\s*\{[^}]*outline:\s*3px/u);
});

test("Dersiam app bundle and stylesheet match the checked-in snapshot", async () => {
  assert.ok(existsSync(scriptUrl), "Dersiam JavaScript bundle is missing");
  assert.ok(existsSync(styleUrl), "Dersiam stylesheet is missing");

  const [script, style] = await Promise.all([
    readFile(scriptUrl),
    readFile(styleUrl)
  ]);
  const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex").toUpperCase();

  assert.equal(sha256(script), "B84B359289C947AB4144FFF71DAE13C6D976BE5B9FC1597F50C61CFDCBF17925");
  assert.equal(sha256(style), "A76D6717AF2EC84429588ED69FB6EC647CE4C980D0FB73C60D612B64766ABD99");
});

test("Mutaalaa bridge adds one catalog menu and encodes search handoff", async () => {
  assert.ok(existsSync(bridgeUrl), "Mutaalaa return bridge is missing");
  assert.ok(existsSync(bridgeStyleUrl), "Mutaalaa catalog menu styles are missing");
  const bridge = await readFile(bridgeUrl, "utf8");
  const observers = [];
  const documentListeners = [];
  let headerTools = null;
  const assignedUrls = [];

  function createElement(tagName) {
    return {
      tagName,
      attributes: {},
      children: [],
      listeners: {},
      dataset: {},
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      addEventListener(type, handler) {
        this.listeners[type] = handler;
      },
      querySelector(selector) {
        const className = selector.slice(1);
        const visit = (node) => {
          for (const child of node.children) {
            if (child.className?.split(/\s+/u).includes(className)) return child;
            const nested = visit(child);
            if (nested) return nested;
          }
          return null;
        };
        return visit(this);
      }
    };
  }

  const document = {
    documentElement: {},
    addEventListener(type, handler, options) {
      documentListeners.push({ type, handler, options });
    },
    querySelectorAll() {
      return [];
    },
    querySelector(selector) {
      assert.equal(selector, "#header-bar .header-tools");
      return headerTools;
    },
    createElement
  };
  class MutationObserver {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }

    observe(target, options) {
      assert.equal(target, document.documentElement);
      assert.equal(options.childList, true);
      assert.equal(options.subtree, true);
    }
  }

  vm.runInNewContext(bridge, {
    document,
    MutationObserver,
    URLSearchParams,
    window: {
      location: {
        hash: "",
        assign(url) {
          assignedUrls.push(url);
        }
      }
    }
  });
  assert.equal(observers.length, 1);
  assert.equal(documentListeners.length, 1);
  assert.equal(documentListeners[0].type, "click");
  assert.equal(documentListeners[0].options, true);
  assert.equal(headerTools, null);

  headerTools = {
    children: [],
    querySelector(selector) {
      const className = selector.slice(1);
      return this.children.find((child) =>
        child.className?.split(/\s+/u).includes(className)
      ) ?? null;
    },
    prepend(child) {
      this.children.unshift(child);
    }
  };
  observers[0].callback();
  observers[0].callback();

  assert.equal(headerTools.children.length, 2);
  const returnLink = headerTools.children.find((child) =>
    child.className.includes("maktabah-return-link")
  );
  const menu = headerTools.children.find((child) =>
    child.className.includes("maktabah-catalog-menu")
  );
  assert.equal(returnLink.tagName, "a");
  assert.equal(returnLink.href, "/index.html");
  assert.equal(returnLink.attributes["aria-label"], "Maktabah Kitab");
  assert.equal(returnLink.textContent, "Maktabah");
  assert.match(returnLink.className, /\bneu-button\b/u);

  const findClass = (className) => menu.querySelector(`.${className}`);
  const form = findClass("maktabah-search-form");
  const search = findClass("maktabah-search-input");
  const target = findClass("maktabah-search-target");
  assert.ok(form);

  const links = [];
  const collectLinks = (node) => {
    for (const child of node.children) {
      if (child.tagName === "a") links.push(child);
      collectLinks(child);
    }
  };
  collectLinks(menu);
  assert.deepEqual(
    links.map(({ href }) => href),
    ["/index.html", "/dersler.html", "/index.html?saved=1", "/dersler.html?saved=1"]
  );

  search.value = "Mektub 1 & 2";
  target.value = "dersler";
  form.listeners.submit({ preventDefault() {} });
  assert.deepEqual(assignedUrls, ["/dersler.html?q=Mektub+1+%26+2"]);
});
