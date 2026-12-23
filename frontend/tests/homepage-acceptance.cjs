/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const site = process.env.QA_SITE || "http://localhost:3221";
const api = process.env.QA_API || "http://127.0.0.1:3330";
for (const url of [site, api]) assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6lWQAAAAASUVORK5CYII=", "base64");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function run() {
  fs.mkdirSync(".cache/homepage-evidence", { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER, headless: true });
  try {
    const noScript = await browser.newContext({ javaScriptEnabled: false });
    const staticPage = await noScript.newPage();
    await staticPage.goto(site);
    assert.equal(await staticPage.locator(".promo-panel").first().isVisible(), true, "Cached hero must not depend on a hidden streamed segment or hydration");
    assert.equal(await staticPage.locator(".product-card").first().isVisible(), true);
    await noScript.close();
    for (const width of [320, 390, 768, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 901 });
      const page = await context.newPage();
      const errors = [], browserHomeRequests = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("request", r => { if (r.url().includes("/api/v1/home/")) browserHomeRequests.push(r.url()); });
      await page.route("https://res.cloudinary.com/**", route => route.fulfill({ contentType: "image/png", body: png }));
      await page.clock.install();
      const response = await page.goto(site);
      const html = await response.text();
      assert.match(html, /Promotion version/);
      assert.match(html, /Arcade Credit/); // Data is present before client-side fetching/hydration.
      await page.waitForFunction(() => !document.querySelector(".rotation-control").disabled);
      assert.equal(browserHomeRequests.length, 0);
      assert.equal(await page.locator(".product-card").count(), 12);
      assert.equal(await page.locator("footer").count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const firstImage = page.locator(".promo-panel img").first();
      assert.equal(await firstImage.getAttribute("fetchpriority"), "high");
      assert.notEqual(await firstImage.getAttribute("loading"), "lazy");
      assert.equal(await page.locator(".promo-panel img").nth(1).getAttribute("loading"), "lazy");
      assert.equal(await page.locator(".product-card img[loading=lazy]").count(), 12);
      assert.match(await page.locator(".product-card img").first().getAttribute("srcset"), /f_auto,q_auto,c_limit,w_/);
      assert.match(html, /rel="preload"[^>]+as="image"/);
      const active = () => page.locator(".promo-panel.is-active").getAttribute("href");
      const initial = await active();
      await page.clock.fastForward(6100);
      await page.waitForTimeout(500);
      assert.notEqual(await active(), initial, "Automatic rotation did not advance");
      await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: true }); document.dispatchEvent(new Event("visibilitychange")); });
      const hidden = await active();
      await page.clock.fastForward(13000);
      assert.equal(await active(), hidden, "Hidden tab failed to pause rotation");
      await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, value: false }); document.dispatchEvent(new Event("visibilitychange")); });
      if (width === 1440) {
        const panel = await page.locator(".promo-panel").first().boundingBox();
        await page.mouse.move(panel.x + 10, panel.y + 10);
        const hover = await active();
        await page.clock.fastForward(13000);
        assert.equal(await active(), hover, "Hover failed to pause rotation");
        await page.mouse.move(0, 0);
      }
      await page.getByRole("button", { name: "Next promotion", exact: true }).click();
      await page.waitForTimeout(500);
      const manual = await active();
      await page.locator(".search input").focus();
      await page.mouse.move(0, 0);
      await page.clock.fastForward(13000);
      assert.equal(await active(), manual, "Manual interaction must stay paused");
      await page.getByRole("button", { name: "Resume automatic promotion rotation", exact: true }).click();
      await page.locator(".search input").focus();
      await page.mouse.move(0, 0);
      await page.clock.fastForward(6100);
      await page.waitForTimeout(500);
      assert.notEqual(await active(), manual, "Explicit resume did not restart");
      await page.locator(".promo-panel").first().focus();
      await page.waitForTimeout(500);
      const focused = await active();
      await page.clock.fastForward(13000);
      assert.equal(await active(), focused, "Focus failed to pause");
      await page.getByRole("button", { name: "Previous promotion", exact: true }).focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(700);
      assert.notEqual(await active(), focused, "Arrow navigation failed");
      if (width === 390) {
        await page.locator(".promo-controls button[aria-pressed]").first().click();
        await page.waitForTimeout(500);
        const rect = await page.locator(".promo-strip").boundingBox();
        const cdp = await context.newCDPSession(page);
        const y = Math.round(rect.y + 90);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 340, y }] });
        for (const x of [280, 220, 150, 80, 40]) {
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
          await page.waitForTimeout(40);
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(700);
        assert.match(await active(), /ember/, "Mobile swipe failed");
      }
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => document.querySelector(".rotation-control").disabled);
      const reduced = await active();
      await page.clock.fastForward(13000);
      assert.equal(await active(), reduced);
      assert.ok(parseFloat(await page.locator(".product-card").first().evaluate(el => getComputedStyle(el).transitionDuration)) < .001);
      await page.locator(".product-card").first().focus();
      await page.locator(".product-card img").first().evaluate(img => img.dispatchEvent(new Event("error")));
      await page.locator('.product-card img[src$="/covers/catalog-demo.svg"]').first().waitFor();
      await page.screenshot({ path: `.cache/homepage-evidence/home-${width}.png`, fullPage: true });
      await page.route("**/api/v1/products?**", async route => {
        await sleep(600);
        return route.fulfill({ json: { data: [], meta: { total: 0 } } });
      });
      await page.goto(site + "/products");
      await page.getByRole("status", { name: "Loading products", exact: true }).waitFor();
      assert.equal(await page.locator(".skeleton-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(/\s+/).length), width > 900 ? 4 : width > 700 ? 3 : 2);
      await page.getByText("There are no products available right now.", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}: SSR, priority/lazy images, autoplay, manual/focus/reduced motion, fallback, layout`);
      await context.close();
    }
    const request = await browser.newContext();
    // Prime the currently rendered version, then simulate an administrator updating the source.
    const before = await request.request.get(site);
    const previous = (await before.text()).match(/Promotion version (\d+)/)[1];
    const version = Number(previous) + 1;
    const started = Date.now();
    await request.request.post(api + "/qa/control", { data: { version } });
    await sleep(31000);
    let updated = false;
    for (let attempt = 0; attempt < 35; attempt++) {
      const response = await request.request.get(site, { headers: { Authorization: "Bearer private-fixture", Cookie: "session=private-fixture" } });
      if ((await response.text()).includes(`Promotion version ${version}`)) { updated = true; break; }
      await sleep(1000);
    }
    assert.ok(updated, "Admin source update did not propagate through ISR");
    const control = await (await request.request.get(api + "/qa/control")).json();
    assert.ok(control.calls.filter(call => call.path.includes("/home/")).every(call => !call.authorization && !call.cookie));
    console.log(`PASS ISR public-only cache: updated source visible after ${Date.now() - started}ms; browser credentials never forwarded`);
    await request.close();
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
