/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.QA_BASE_URL || "http://localhost:3200";

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER, headless: true });
  try {
    for (const width of [390, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    const user = { id: "fixture-user", aud: "authenticated", role: "authenticated", email: "fixture@example.test", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
    const token = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: user.id, exp: Math.floor(Date.now()/1000)+3600 }), "fixture"].join(".");
    const session = { access_token: token, refresh_token: "fixture-refresh", expires_in: 3600, token_type: "bearer", user };
    const product = {slug:"nebula-quest-demo",title:"Nebula Quest",platform:"Steam",region:"Europe",artwork_url:"/covers/nebula-quest-demo.webp"};
    let cart = [], attempts = [], order = null, interrupted = false, firstQuote = true;
    const line = {offer_id:"fixture-offer",slug:product.slug,title:product.title,seller:"Arcade Harbor",quantity:1,last_seen_price_cents:1699,price_cents:1799,available_quantity:3,available:true};
    await page.route("https://example.supabase.co/auth/v1/**", async route => {
      const path = new URL(route.request().url()).pathname;
      await route.fulfill({ json: path.endsWith("/token") ? session : path.endsWith("/user") ? user : {}, headers: {"access-control-allow-origin":"*"} });
    });
    await page.addInitScript(() => {
      if (!localStorage.getItem("test-seeded")) {
        localStorage.setItem("keydistrict-cart-v1", JSON.stringify([{slug:"nebula-quest-demo",offerId:"fixture-offer",quantity:1,seenPriceCents:1699}]));
        localStorage.setItem("test-seeded","yes");
      }
    });
    await page.route("https://example.com/api/v1/**", async route => {
      const path = new URL(route.request().url()).pathname;
      const request = route.request();
      const body = request.postDataJSON();
      let data, status = 200;
      if (path.endsWith("/offers")) data = [{id:line.offer_id,seller:{name:line.seller},price_cents:1799,available_quantity:3}];
      else if (path.includes("/products/")) data = product;
      else if (path.endsWith("/cart/merge")) { cart = [line]; data = [{offer_id:line.offer_id,added:1,remaining:0}]; }
      else if (path.endsWith("/cart")) data = cart;
      else if (path.endsWith("/checkout/quote")) {
        const accepted = body.accepted_prices?.length > 0;
        data = {items:[{...line,price_changed:!accepted,stock_unavailable:firstQuote,line_total_cents:1799}],subtotal_cents:1799,ready:accepted && !firstQuote};
        firstQuote = false;
      } else if (path.endsWith("/checkout")) {
        attempts.push({key:request.headers()["idempotency-key"],body});
        if (body.simulate_failure) return route.fulfill({status:409,json:{error:{message:"Simulated payment declined."}},headers:{"access-control-allow-origin":"*"}});
        order = {order_id:"fixture-order",created_at:new Date().toISOString(),status:"PAID",total_cents:1799,items:[{offer_id:line.offer_id,product_title:line.title,platform_label:"Steam",region_label:"Europe",seller_name:line.seller,unit_price_cents:1799,quantity:1,keys:["DEMO-FIXTURE-ONLY"]}]};
        cart = [];
        if (!interrupted) { interrupted = true; return route.abort(); }
        data = {order_id:order.order_id};
      } else if (path.endsWith("/orders")) data = order ? [{...order,items:undefined}] : [];
      else if (path.endsWith("/orders/fixture-order")) data = order;
      else { data = []; status = 404; }
      await route.fulfill({status,json:{data,meta:{total:order?1:0}},headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto(base+"/cart");
    await page.getByRole("link",{name:/Sign in to checkout/}).click();
    await page.getByLabel("Email").fill("fixture@example.test");
    await page.getByLabel("Password").fill("fixture-password");
    await page.getByRole("button",{name:"Sign in",exact:true}).click();
    await page.waitForURL(/\/cart$/);
    await page.getByRole("button",{name:"Review checkout"}).click();
    await page.getByText("Insufficient stock or offer unavailable.", {exact:false}).waitFor();
    await page.getByRole("button",{name:"Recheck availability"}).click();
    await page.getByText("Price changed from").waitFor();
    await page.getByRole("button",{name:"Confirm changed prices"}).click();
    await page.getByRole("button",{name:/Simulate payment/}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({path:`docs/screenshots/phase7d/checkout-${width}.png`,fullPage:true});
    await page.getByRole("button",{name:/Simulate decline/}).click();
    await page.getByText("Simulated payment declined.").waitFor();
    await page.getByRole("button",{name:"Review checkout"}).click();
    await page.getByRole("button",{name:"Confirm changed prices"}).click();
    await page.getByRole("button",{name:/Simulate payment/}).click();
    await page.getByText("Payment outcome unknown.",{exact:false}).waitFor();
    await page.reload();
    await page.getByRole("button",{name:"Retry payment"}).click();
    await page.waitForURL(/orders\/fixture-order/);
    assert.equal(attempts.length, 3);
    assert.deepEqual(attempts[1], attempts[2]);
    assert.notEqual(attempts[0].key,attempts[1].key);
    await page.getByRole("button",{name:"Reveal key"}).click();
    await page.getByRole("button",{name:"Copy key"}).click();
    await page.getByRole("button",{name:"Copied"}).waitFor();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),"DEMO-FIXTURE-ONLY");
    await page.getByRole("button",{name:"Hide key"}).click();
    assert.equal(await page.getByText("DEMO-FIXTURE-ONLY").count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({path:`docs/screenshots/phase7d/order-${width}.png`,fullPage:true});
    await page.goto(base+"/account");
    await page.getByRole("link",{name:/View purchase/}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({path:`docs/screenshots/phase7d/account-${width}.png`,fullPage:true});
    await page.getByRole("link",{name:"Orders & library",exact:true}).click();
    await page.getByRole("link",{name:/View purchase/}).waitFor();
    assert.equal(await page.getByText("DEMO-FIXTURE-ONLY").count(),0);
    await page.getByRole("link",{name:"Overview",exact:true}).click();
    await page.getByRole("button",{name:"Sign out"}).click();
    await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor();
    await page.goto(base+"/orders/fixture-order");
    await page.getByRole("link",{name:"Sign in to view your orders"}).waitFor();
    assert.equal(await page.getByText("DEMO-FIXTURE-ONLY").count(),0);
    await context.close();
    console.log(`PASS fixture sign-in, cart merge, changed price, decline, interrupted retry, reveal/copy and logout at ${width}px`);
    }
  } finally { await browser.close(); }
}
fs.mkdirSync("docs/screenshots/phase7d",{recursive:true});
run().catch(error=>{console.error(error);process.exitCode=1;});
