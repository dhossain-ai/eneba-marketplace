/* eslint-disable @typescript-eslint/no-require-imports */
// Loopback-only browser acceptance. Synthetic API data; no real authentication or mutations.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const site = process.env.QA_SITE || "http://localhost:3220";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(site).hostname));
const info = ["about", "contact", "trust", "faq", "how-to-buy", "activation", "refunds", "news", "giveaways", "community", "terms", "privacy"];

async function run() {
  fs.mkdirSync(".cache/footer-evidence", { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER, headless: true });
  try {
    for (const width of [320, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        return route.fulfill({ json: path.endsWith("/facets") ? { data: { platforms: [], regions: [] } } : { data: [], meta: { total: 0 } } });
      });
      await page.route("**/auth/v1/**", route => route.fulfill({ status: 401, json: { message: "No fixture session" } }));
      for (const path of ["/", "/products", "/products/demo-missing", "/cart", "/account", "/orders", "/orders/demo-missing", "/info/giveaways"]) {
        assert.equal((await page.goto(site + path)).status(), 200, path);
        await page.locator(".storefront-footer").waitFor();
        assert.equal(await page.locator("footer").count(), 1, path);
        assert.equal(await page.locator(".site-header").count(), 1, path);
        await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth);
        const bounds = await page.evaluate(() => ({
          footer: document.querySelector("footer").getBoundingClientRect().top + scrollY,
          main: document.querySelector("main").getBoundingClientRect().bottom + scrollY,
          bottom: document.querySelector("footer").getBoundingClientRect().bottom + scrollY,
          height: innerHeight,
        }));
        assert.ok(bounds.footer >= bounds.main - 1, `${path}: footer overlaps content`);
        assert.ok(bounds.bottom >= bounds.height - 1, `${path}: short-page footer above viewport bottom`);
      }
      const footer = page.locator("footer");
      assert.equal(await footer.getByRole("navigation", { name: "Footer navigation" }).getByRole("heading").count(), 5);
      assert.equal(await footer.locator(".payment-logos img").count(), 6);
      await footer.locator("img").evaluateAll(images => images.forEach(image => { image.loading = "eager"; }));
      await page.waitForFunction(() => [...document.querySelectorAll("footer img")].every(image => image.complete && image.naturalWidth > 0));
      assert.match(await footer.innerText(), /All payments are simulated/);
      assert.match(await footer.innerText(), /No Trustpilot affiliation or verification/);
      const links = await footer.locator("a").evaluateAll(anchors => anchors.map(a => a.getAttribute("href")));
      assert.ok(links.every(href => href.startsWith("/") || href === "https://github.com/dhossain-ai/eneba-marketplace"));
      assert.equal(links.filter(href => href.startsWith("/info/community#")).length, 5);
      const input = footer.getByRole("textbox", { name: "A little more play in your inbox" });
      const button = footer.getByRole("button", { name: "Subscribe", exact: true });
      await button.click();
      assert.equal(await input.evaluate(el => el.validity.valueMissing), true);
      await input.fill("invalid-email");
      await button.click();
      assert.equal(await input.evaluate(el => el.validity.typeMismatch), true);
      assert.equal(await footer.locator(".newsletter-status").innerText(), "");
      let submissions = 0;
      const countSubmissions = request => { if (request.method() !== "GET") submissions++; };
      page.on("request", countSubmissions);
      await input.fill("player@example.test");
      await input.press("Enter");
      await footer.getByRole("status").filter({ hasText: "No email was stored or sent" }).waitFor();
      assert.equal(await input.inputValue(), "");
      assert.equal(submissions, 0, "Newsletter made a network mutation");
      await input.fill("again@example.test");
      await button.click();
      assert.match(await footer.locator(".newsletter-status").innerText(), /Demo complete/);
      await input.focus();
      await page.keyboard.press("Tab");
      assert.equal(await button.evaluate(el => document.activeElement === el), true);
      page.off("request", countSubmissions);
      await footer.screenshot({ path: `.cache/footer-evidence/footer-${width}.png` });
      // Real local HTTP responses for every internal footer destination.
      for (const href of new Set(links.filter(href => href.startsWith("/")))) {
        assert.equal((await page.request.get(site + href.split("#")[0])).status(), 200, href);
      }
      for (const slug of info) {
        assert.equal((await page.goto(`${site}/info/${slug}`)).status(), 200);
        assert.ok(await page.locator("main h1").innerText());
        assert.ok(await page.locator("main section").count() >= 2);
      }
      assert.equal((await page.goto(`${site}/info/not-a-real-page`)).status(), 404);
      await page.goto(site + "/admin");
      assert.equal(await page.locator("footer").count(), 0);
      assert.equal(await page.locator(".site-header").count(), 0);
      assert.equal(errors.length, 0, errors.join("\n"));
      console.log(`PASS footer ${width}px: routes, links, images, validation, keyboard, layout, admin separation`);
      await page.close();
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
