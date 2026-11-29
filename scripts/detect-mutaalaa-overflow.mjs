const { chromium } = await import("file:///C:/Users/riski/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright/index.mjs");

const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true
});

const context = await browser.newContext({
  viewport: { width: 320, height: 800 },
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15"
});
const page = await context.newPage();

await page.goto("http://localhost:4199/mutaalaa.html", { waitUntil: "networkidle" });
await page.waitForTimeout(1000);

const overflowingElements = await page.evaluate(() => {
  const elements = document.querySelectorAll("*");
  const docWidth = document.documentElement.clientWidth;
  const results = [];
  for (const el of elements) {
    const rect = el.getBoundingClientRect();
    if (rect.right > docWidth + 1 || el.scrollWidth > docWidth + 1) {
      results.push({
        tag: el.tagName,
        className: el.className,
        id: el.id,
        right: Math.round(rect.right),
        width: Math.round(rect.width),
        scrollWidth: el.scrollWidth
      });
    }
  }
  return results;
});

console.log("Overflowing elements in mutaalaa.html at 320px:", JSON.stringify(overflowingElements.slice(0, 10), null, 2));

await browser.close();
