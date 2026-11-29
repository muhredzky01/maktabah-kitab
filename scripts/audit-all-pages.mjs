import { mkdir } from "node:fs/promises";

const { chromium } = await import("file:///C:/Users/riski/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright/index.mjs");

const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true
});

const widths = [320, 360, 390, 768, 1024, 1440];
const routes = [
  { name: "katalog-kitab", url: "http://localhost:4199/" },
  { name: "al-quran", url: "http://localhost:4199/quran" },
  { name: "lessons-dersler", url: "http://localhost:4199/dersler.html" },
  { name: "study-mutaalaa", url: "http://localhost:4199/mutaalaa.html" }
];

console.log("=== COMPREHENSIVE 4-CATALOG AUDIT ===");

let totalErrors = 0;
let totalOverflows = 0;

for (const width of widths) {
  const height = width >= 768 ? 900 : 800;
  const context = await browser.newContext({
    viewport: { width, height },
    userAgent: width <= 414
      ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
      : undefined
  });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on("console", msg => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  for (const route of routes) {
    try {
      await page.goto(route.url, { waitUntil: "networkidle", timeout: 15000 });
      await page.waitForTimeout(600);

      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          hasHScroll: doc.scrollWidth > doc.clientWidth,
          diff: doc.scrollWidth - doc.clientWidth
        };
      });

      const navPresent = await page.evaluate((w) => {
        if (w <= 720) {
          const mobileNav = document.querySelector(".mobile-nav, .mk-mobile-nav, .quran-bottom-nav");
          return {
            hasMobileNav: !!mobileNav,
            navLinksCount: mobileNav ? mobileNav.querySelectorAll("a").length : 0
          };
        } else {
          const mainNav = document.querySelector(".main-nav, .header-inner nav, .desktop-nav");
          return {
            hasMainNav: !!mainNav,
            navLinksCount: mainNav ? mainNav.querySelectorAll("a").length : 0
          };
        }
      }, width);

      if (overflow.hasHScroll) {
        console.error(`[OVERFLOW] ${route.name} at ${width}px: scrollWidth ${overflow.scrollWidth} > clientWidth ${overflow.clientWidth} (+${overflow.diff}px)`);
        totalOverflows++;
      } else {
        console.log(`[PASS] ${route.name} at ${width}px: perfect width (${overflow.clientWidth}px), nav links: ${navPresent.navLinksCount}`);
      }

      if (consoleErrors.length > 0) {
        console.warn(`[CONSOLE ERRORS] ${route.name} at ${width}px:`, consoleErrors);
        totalErrors += consoleErrors.length;
        consoleErrors.length = 0;
      }
    } catch (err) {
      console.error(`[ERROR] loading ${route.name} at ${width}px:`, err.message);
      totalErrors++;
    }
  }
  await context.close();
}

console.log(`=== AUDIT SUMMARY: ${totalOverflows} overflows, ${totalErrors} errors ===`);
await browser.close();
process.exit(totalOverflows + totalErrors > 0 ? 1 : 0);
