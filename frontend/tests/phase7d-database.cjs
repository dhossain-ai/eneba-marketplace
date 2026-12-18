/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const site = process.env.QA_BASE_URL || "http://localhost:3202";
const api = process.env.QA_API || "http://127.0.0.1:18092";
async function run() {
  const product = (await (await fetch(api+"/api/v1/products/nebula-quest-demo")).json()).data;
  const offers = (await (await fetch(api+"/api/v1/products/nebula-quest-demo/offers")).json()).data;
  const offer = offers.find(item => item.available_quantity >= 2);
  assert.ok(offer, "disposable fixture needs two keys");
  const browser = await chromium.launch({executablePath:process.env.QA_BROWSER,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900},permissions:["clipboard-read","clipboard-write"]});
    let successful = 0, committedOrder, accessToken;
    const attempts = [];
    await page.route("https://example.supabase.co/auth/v1/**", async route => {
      const url = new URL(route.request().url());
      const response = await route.fetch({url:api+url.pathname+url.search});
      if (url.pathname.endsWith("/token") && response.ok()) accessToken = (await response.json()).access_token;
      await route.fulfill({response,headers:{...response.headers(),"access-control-allow-origin":"*"}});
    });
    await page.route("https://example.com/api/v1/**", async route => {
      const url = new URL(route.request().url());
      const response = await route.fetch({url:api+url.pathname+url.search});
      if (url.pathname.endsWith("/checkout")) {
        attempts.push({key:route.request().headers()["idempotency-key"],body:route.request().postDataJSON(),status:response.status()});
        if (response.ok() && successful++ === 0) {
          committedOrder = (await response.json()).data.order_id;
          return route.abort();
        }
      }
      await route.fulfill({response,headers:{...response.headers(),"access-control-allow-origin":"*"}});
    });
    await page.addInitScript(({slug,offerId,price})=>{
      if(!localStorage.getItem("test-seeded")){
        localStorage.setItem("keydistrict-cart-v1",JSON.stringify([{slug,offerId,quantity:1,seenPriceCents:price-100}]));
        localStorage.setItem("test-seeded","yes");
      }
    },{slug:product.slug,offerId:offer.id,price:offer.price_cents});
    await page.goto(site+"/cart");
    await page.getByRole("button",{name:/Increase quantity/}).click();
    await page.locator(".summary-total strong").getByText(new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(offer.price_cents*2/100)).waitFor();
    await page.getByRole("link",{name:/Sign in to checkout/}).click();
    async function signIn(email){
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill("fixture-only-password");
      await page.getByRole("button",{name:"Sign in",exact:true}).click();
    }
    await signIn("first@example.test");
    await page.waitForURL(/\/cart$/);
    await page.getByRole("button",{name:"Review checkout"}).click();
    await page.getByText("Price changed from",{exact:false}).waitFor();
    await page.getByRole("button",{name:"Confirm changed prices"}).click();
    await page.getByRole("button",{name:/Simulate decline/}).click();
    await page.getByText("Simulated payment declined.",{exact:false}).waitFor();
    await page.getByRole("button",{name:"Review checkout"}).click();
    await page.getByRole("button",{name:"Confirm changed prices"}).click();
    await page.getByRole("button",{name:/Simulate payment/}).click();
    await page.getByText("Payment outcome unknown.",{exact:false}).waitFor();
    await page.reload();
    await page.getByRole("button",{name:"Retry payment"}).click();
    await page.waitForURL(/\/orders\//);
    assert.ok(page.url().endsWith(committedOrder));
    assert.deepEqual(attempts.map(item=>item.status),[409,201,200]);
    assert.deepEqual(attempts[1].body,attempts[2].body);
    assert.equal(attempts[1].key,attempts[2].key);
    await page.getByRole("button",{name:"Reveal key"}).first().waitFor();
    assert.equal(await page.getByRole("button",{name:"Reveal key"}).count(),2);
    await page.getByRole("button",{name:"Reveal key"}).first().click();
    const code = await page.locator("code").first().innerText();
    await page.getByRole("button",{name:"Copy key"}).first().click();
    await page.getByRole("button",{name:"Copied"}).waitFor();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),code);
    await page.getByRole("button",{name:"Hide key"}).click();
    assert.equal(await page.getByText(code,{exact:true}).count(),0);
    const summary = await (await fetch(api+"/api/v1/orders",{headers:{Authorization:"Bearer "+accessToken}})).json();
    assert.equal(summary.data.length,1);
    assert.equal(JSON.stringify(summary).includes(code),false);
    await page.goto(site+"/account");
    await page.getByRole("button",{name:"Sign out"}).click();
    await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor();
    await page.goto(site+"/orders/"+committedOrder);
    await page.getByRole("link",{name:"Sign in to view your orders"}).click();
    await signIn("second@example.test");
    await page.waitForURL(/\/orders\//);
    await page.getByRole("alert").waitFor();
    const denied = await fetch(api+"/api/v1/orders/"+committedOrder,{headers:{Authorization:"Bearer "+accessToken}});
    assert.equal(denied.status,404);
    assert.equal(await page.locator("code").count(),0);
    const ownOrders = await (await fetch(api+"/api/v1/orders",{headers:{Authorization:"Bearer "+accessToken}})).json();
    assert.equal(ownOrders.data.length,0);
    console.log("PASS real Go/PostgreSQL browser purchase: decline, committed-but-interrupted checkout, idempotent replay, two demo keys, copy, protected summary, other-owner 404");
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
