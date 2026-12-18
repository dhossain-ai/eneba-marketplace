/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.QA_BASE_URL || "http://localhost:3200";
const product = { id: "p1", slug: "nebula-quest-demo", title: "Nebula Quest", kind: "game_key", platform: "Steam", region: "Europe", artwork_url: "/covers/nebula-quest-demo.webp", from_price_cents: 1799, reference_price_cents: null, available: true };
const offer = { id: "o1", seller: { name: "Arcade Harbor" }, price_cents: 1799, available_quantity: 3 };
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER, headless: true });
  try {
    for (const width of [390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      await page.addInitScript(() => {
        if (!localStorage.getItem("phase7d-seeded")) {
          localStorage.setItem("keydistrict-cart-v1", JSON.stringify([{ slug: "nebula-quest-demo", offerId: "o1", quantity: 1, seenPriceCents: 1799 }]));
          localStorage.setItem("phase7d-seeded", "true");
        }
      });
      await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        await new Promise(resolve => setTimeout(resolve, 350));
        await route.fulfill({ json: { data: path.endsWith("/offers") ? [offer] : product }, headers: { "access-control-allow-origin": "*" } });
      });
      await page.goto(base + "/cart");
      await page.getByText("Loading cart…").waitFor();
      assert.equal(await page.locator(".summary-total strong").innerText(), "—");
      await page.getByRole("button", { name: "Increase quantity of Nebula Quest" }).click();
      await page.locator(".summary-total strong").getByText("€35.98").waitFor();
      await page.reload();
      await page.locator(".summary-total strong").getByText("€35.98").waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      fs.mkdirSync("docs/screenshots/phase7d", { recursive: true });
      const increase = page.getByRole("button", { name: "Increase quantity of Nebula Quest" });
      await increase.focus();
      assert.equal(await increase.evaluate(el => el.matches(":focus-visible")), true);
      assert.equal(await increase.evaluate(el => parseFloat(getComputedStyle(el).transitionDuration) < 0.01), true);
      await page.screenshot({ path: `docs/screenshots/phase7d/cart-${width}.png`, fullPage: true });
      await page.goto(base + "/account?next=%2Fcart");
      await page.getByRole("button", { name: "Show", exact: true }).click();
      assert.equal(await page.getByLabel("Password", { exact: true }).getAttribute("type"), "text");
      await page.getByRole("button", { name: "Hide", exact: true }).click();
      await page.getByRole("button", { name: "Create account" }).click();
      await page.getByRole("heading", { name: "Create your account" }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.screenshot({ path: `docs/screenshots/phase7d/auth-${width}.png`, fullPage: true });
      await page.close();
      console.log(`PASS guest cart and authentication UI at ${width}px`);
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
