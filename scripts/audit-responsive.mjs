import { mkdir, writeFile } from "node:fs/promises";

// Launch Playwright via local Chrome
const { chromium } = await import("file:///C:/Users/riski/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright/index.mjs");

const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true
});

const widths = [320, 360, 375, 390, 414, 768, 1024, 1440];
const outputDir = "docs/verification/audit";
await mkdir(outputDir, { recursive: true });

const routes = [
  { name: "katalog", url: "http://localhost:4199/quran" },
  { name: "mushaf", url: "http://localhost:4199/quran/mushaf" },
  { name: "tafsir", url: "http://localhost:4199/quran/tafsir?source=tabari&volume=1&part=1&page=1" },
  { name: "reader-surah", url: "http://localhost:4199/quran/surah/1" }
];

console.log("=== STARTING PLAYWRIGHT RESPONSIVE AUDIT ===");

const auditReport = {
  viewports: {},
  hypotheses: {}
};

for (const width of widths) {
  const height = width >= 768 ? 900 : 800;
  const context = await browser.newContext({
    viewport: { width, height },
    userAgent: width <= 414
      ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
      : undefined
  });
  const page = await context.newPage();

  auditReport.viewports[width] = {};

  for (const route of routes) {
    try {
      await page.goto(route.url, { waitUntil: "networkidle", timeout: 20000 });
      await page.waitForTimeout(1000);

      // Check document overflow
      const pageMetrics = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          hasHScroll: doc.scrollWidth > doc.clientWidth
        };
      });

      // Find all overflowing or clipped elements
      const elementIssues = await page.evaluate((vpWidth) => {
        const issues = [];
        const all = document.querySelectorAll(".quran-main *");
        for (const el of all) {
          const rect = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);

          // Viewport right overflow
          if (rect.right > vpWidth + 1.5 && rect.width > 0 && style.display !== "none") {
            issues.push({
              tag: el.tagName.toLowerCase(),
              className: typeof el.className === "string" ? el.className : "",
              id: el.id,
              type: "viewport_overflow",
              rect: { left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width) },
              text: el.textContent?.trim().slice(0, 30)
            });
          }

          // Inner scroll overflow on elements without overflow: auto/scroll
          if (el.scrollWidth > el.clientWidth + 2 && style.overflowX !== "auto" && style.overflowX !== "scroll" && el.clientWidth > 0 && style.display !== "none") {
            issues.push({
              tag: el.tagName.toLowerCase(),
              className: typeof el.className === "string" ? el.className : "",
              id: el.id,
              type: "inner_scroll_overflow",
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              text: el.textContent?.trim().slice(0, 30)
            });
          }

          // Touch target size check for interactive buttons/links
          const isInteractive = el.matches("button, a, input, select, [role='button'], [tabindex='0']");
          if (isInteractive && style.display !== "none" && style.visibility !== "hidden") {
            if (rect.width > 0 && rect.height > 0 && (rect.width < 43.5 || rect.height < 43.5)) {
              issues.push({
                tag: el.tagName.toLowerCase(),
                className: typeof el.className === "string" ? el.className : "",
                type: "touch_target_too_small",
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                text: el.textContent?.trim().slice(0, 30)
              });
            }
          }

          // Input font size < 16px (causes iOS zoom)
          if (el.matches("input, select, textarea") && style.display !== "none") {
            const fSize = parseFloat(style.fontSize);
            if (fSize < 15.5) {
              issues.push({
                tag: el.tagName.toLowerCase(),
                className: typeof el.className === "string" ? el.className : "",
                type: "font_size_below_16px",
                fontSize: style.fontSize,
                placeholder: el.placeholder || el.name
              });
            }
          }
        }
        return issues;
      }, width);

      // Save screenshot
      const shotPath = `${outputDir}/${route.name}-${width}.png`;
      await page.screenshot({ path: shotPath, fullPage: false });

      auditReport.viewports[width][route.name] = {
        pageMetrics,
        issuesCount: elementIssues.length,
        issues: elementIssues
      };

      console.log(`[W=${width}] ${route.name}: scrollW=${pageMetrics.scrollWidth}, clientW=${pageMetrics.clientWidth}, issues=${elementIssues.length}`);
    } catch (err) {
      console.error(`Error on W=${width} ${route.name}:`, err.message);
    }
  }

  // Check interactive panels on reader-surah
  try {
    await page.goto("http://localhost:4199/quran/surah/1", { waitUntil: "networkidle" });
    // Open settings panel if toggle button exists
    const settingsToggle = await page.$(".quran-reader-settings-toggle");
    if (settingsToggle) {
      await settingsToggle.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${outputDir}/panel-settings-${width}.png` });
    }

    // Scroll down to check back to top button
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    const bttInfo = await page.evaluate(() => {
      const btt = document.querySelector(".quran-back-to-top");
      if (!btt) return null;
      const rect = btt.getBoundingClientRect();
      const style = window.getComputedStyle(btt);
      return {
        visible: style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0",
        rect: { top: rect.top, bottom: rect.bottom, right: rect.right, width: rect.width, height: rect.height },
        zIndex: style.zIndex,
        bottom: style.bottom
      };
    });
    auditReport.viewports[width]["backToTop"] = bttInfo;
    await page.screenshot({ path: `${outputDir}/scrolled-btt-${width}.png` });
  } catch (e) {
    console.error("Panel check error:", e.message);
  }

  await context.close();
}

// Check Hypotheses a-h specifically
console.log("\n=== TESTING SPECIFIC HYPOTHESES (a - h) ===");

const testPage = await browser.newPage({ viewport: { width: 375, height: 812 } });

// a) .quran-main .quran-btn white-space:nowrap with padding 10px 18px / font 15px in .quran-catalog-item{overflow:hidden}
await testPage.goto("http://localhost:4199/quran", { waitUntil: "networkidle" });
const hypA = await testPage.evaluate(() => {
  const btn = document.querySelector(".quran-catalog-item .quran-btn, .quran-catalog-item .quran-catalog-open");
  const item = document.querySelector(".quran-catalog-item");
  if (!btn || !item) return { found: false };
  const btnStyle = window.getComputedStyle(btn);
  const itemStyle = window.getComputedStyle(item);
  const btnRect = btn.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  return {
    found: true,
    btnWhiteSpace: btnStyle.whiteSpace,
    btnPadding: btnStyle.padding,
    btnFontSize: btnStyle.fontSize,
    itemOverflow: itemStyle.overflow,
    itemWidth: itemRect.width,
    btnWidth: btnRect.width,
    btnRight: btnRect.right,
    itemRight: itemRect.right,
    clipped: btnRect.right > itemRect.right || btn.scrollWidth > btn.clientWidth
  };
});
auditReport.hypotheses.a = hypA;

// b) .quran-catalog-tabs.quran-segmented{flex:none} with .quran-mode-button{white-space:nowrap}
const hypB = await testPage.evaluate(() => {
  const tabs = document.querySelector(".quran-catalog-tabs, .quran-segmented");
  if (!tabs) return { found: false };
  const tabsStyle = window.getComputedStyle(tabs);
  const buttons = Array.from(tabs.querySelectorAll("button, a")).map(b => {
    const s = window.getComputedStyle(b);
    return { text: b.textContent.trim(), whiteSpace: s.whiteSpace, width: b.getBoundingClientRect().width, flex: s.flex };
  });
  return {
    found: true,
    tabsDisplay: tabsStyle.display,
    tabsFlexWrap: tabsStyle.flexWrap,
    scrollWidth: tabs.scrollWidth,
    clientWidth: tabs.clientWidth,
    overflowing: tabs.scrollWidth > tabs.clientWidth,
    buttons
  };
});
auditReport.hypotheses.b = hypB;

// c) .quran-mushaf-previous/next at 351-400px (min-width 80px, font 12px, nowrap): label truncated?
await testPage.setViewportSize({ width: 375, height: 812 });
await testPage.goto("http://localhost:4199/quran/mushaf", { waitUntil: "networkidle" });
const hypC = await testPage.evaluate(() => {
  const prev = document.querySelector(".quran-mushaf-previous");
  const next = document.querySelector(".quran-mushaf-next");
  if (!prev || !next) return { found: false };
  const prevStyle = window.getComputedStyle(prev);
  const nextStyle = window.getComputedStyle(next);
  const prevText = prev.querySelector(".quran-btn-text");
  const nextText = next.querySelector(".quran-btn-text");
  return {
    found: true,
    prevMinHeight: prevStyle.minHeight,
    nextMinHeight: nextStyle.minHeight,
    prevMinWidth: prevStyle.minWidth,
    prevMaxWidth: prevStyle.maxWidth,
    prevScrollWidth: prev.scrollWidth,
    prevClientWidth: prev.clientWidth,
    textTruncated: prev.scrollWidth > prev.clientWidth || next.scrollWidth > next.clientWidth,
    prevTextVisible: prevText ? window.getComputedStyle(prevText).display !== "none" : false
  };
});
auditReport.hypotheses.c = hypC;

// d) .quran-btn-label{display:none} at <=560px on reader toolbar actions and search submit: aria-label / title present?
await testPage.goto("http://localhost:4199/quran/surah/1", { waitUntil: "networkidle" });
const hypD = await testPage.evaluate(() => {
  const actionButtons = Array.from(document.querySelectorAll(".quran-reader-toolbar-actions button, .quran-reader-toolbar-actions a, .quran-catalog-search-submit"));
  const report = actionButtons.map(btn => {
    const label = btn.querySelector(".quran-btn-label");
    const labelStyle = label ? window.getComputedStyle(label) : null;
    return {
      classes: btn.className,
      labelHidden: labelStyle ? labelStyle.display === "none" : null,
      ariaLabel: btn.getAttribute("aria-label"),
      title: btn.getAttribute("title"),
      hasAccessibleName: Boolean(btn.getAttribute("aria-label") || btn.getAttribute("title") || (labelStyle && labelStyle.display !== "none"))
    };
  });
  return report;
});
auditReport.hypotheses.d = hypD;

// e) .quran-tafsir-previous/next{display:none} at <=720px: does .quran-tafsir-step replace its function?
await testPage.goto("http://localhost:4199/quran/tafsir?source=tabari&volume=1&part=1&page=1", { waitUntil: "networkidle" });
const hypE = await testPage.evaluate(() => {
  const prev = document.querySelector(".quran-tafsir-previous");
  const next = document.querySelector(".quran-tafsir-next");
  const step = document.querySelector(".quran-tafsir-step, .quran-tafsir-pager, .quran-tafsir-page-controls");
  return {
    prevDisplay: prev ? window.getComputedStyle(prev).display : null,
    nextDisplay: next ? window.getComputedStyle(next).display : null,
    stepFound: Boolean(step),
    stepHtml: step ? step.outerHTML.slice(0, 200) : null
  };
});
auditReport.hypotheses.e = hypE;

// f) .quran-footnote-panel and .quran-study use vh (not dvh) and without env(safe-area-inset-bottom)
const hypF = await testPage.evaluate(() => {
  const footnote = document.querySelector(".quran-footnote-panel");
  const study = document.querySelector(".quran-study");
  // Inspect CSS rules for footnote and study
  let footnoteCss = "";
  let studyCss = "";
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule.selectorText && rule.selectorText.includes("quran-footnote-panel")) footnoteCss += rule.cssText;
        if (rule.selectorText && rule.selectorText.includes("quran-study")) studyCss += rule.cssText;
      }
    } catch {}
  }
  return {
    footnoteFound: Boolean(footnote),
    studyFound: Boolean(study),
    footnoteUsesVh: footnoteCss.includes("vh"),
    footnoteUsesDvh: footnoteCss.includes("dvh"),
    footnoteHasSafeArea: footnoteCss.includes("safe-area-inset-bottom"),
    studyUsesVh: studyCss.includes("vh"),
    studyUsesDvh: studyCss.includes("dvh"),
    studyHasSafeArea: studyCss.includes("safe-area-inset-bottom")
  };
});
auditReport.hypotheses.f = hypF;

// g) .quran-back-to-top (fixed, z-index 30) overlaps mushaf pager or bottom panel?
await testPage.goto("http://localhost:4199/quran/mushaf", { waitUntil: "networkidle" });
await testPage.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await testPage.waitForTimeout(300);
const hypG = await testPage.evaluate(() => {
  const btt = document.querySelector(".quran-back-to-top");
  const pager = document.querySelector(".quran-mushaf-pager");
  if (!btt || !pager) return { found: false, bttFound: Boolean(btt), pagerFound: Boolean(pager) };
  const bttRect = btt.getBoundingClientRect();
  const pagerRect = pager.getBoundingClientRect();
  const overlaps = !(bttRect.right < pagerRect.left || bttRect.left > pagerRect.right || bttRect.bottom < pagerRect.top || bttRect.top > pagerRect.bottom);
  return {
    found: true,
    bttRect: { top: Math.round(bttRect.top), bottom: Math.round(bttRect.bottom), left: Math.round(bttRect.left), right: Math.round(bttRect.right) },
    pagerRect: { top: Math.round(pagerRect.top), bottom: Math.round(pagerRect.bottom), left: Math.round(pagerRect.left), right: Math.round(pagerRect.right) },
    overlaps
  };
});
auditReport.hypotheses.g = hypG;

// h) On 641-720px: .quran-entry-card (breakpoint 640px) and Quran page (breakpoint 720px) misalignment
await testPage.setViewportSize({ width: 680, height: 800 });
await testPage.goto("http://localhost:4199/quran", { waitUntil: "networkidle" });
const hypH = await testPage.evaluate(() => {
  const entryCard = document.querySelector(".quran-entry-card, .quran-catalog-item");
  let entryCardBreakpoint = 640;
  return {
    viewport: 680,
    entryCardFound: Boolean(entryCard),
    entryCardWidth: entryCard ? entryCard.getBoundingClientRect().width : null
  };
});
auditReport.hypotheses.h = hypH;

await testPage.close();
await browser.close();

await writeFile("docs/verification/audit/audit-report.json", JSON.stringify(auditReport, null, 2));
console.log("=== AUDIT REPORT SAVED TO docs/verification/audit/audit-report.json ===");
