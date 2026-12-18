/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const accounts = JSON.parse(fs.readFileSync(process.env.QA_ACCOUNTS, "utf8"));
const site = "http://localhost:3203";
const api = "http://localhost:18095";
const auth = process.env.QA_SUPABASE_URL;
const key = process.env.QA_SUPABASE_KEY;
// This test purchases seeded inventory and revokes a session. Use only its
// loopback database fixture and two administrator-created disposable accounts.
assert.equal(accounts.length, 2);
for (const account of accounts) {
  assert.match(account.email, /^phase7d-qa-[ab]-[0-9a-f]{12}@example\.test$/);
}
async function run() {
  const product = (await (await fetch(api+"/api/v1/products/nebula-quest-demo")).json()).data;
  const offer = (await (await fetch(api+"/api/v1/products/nebula-quest-demo/offers")).json()).data.find(x=>x.available_quantity>0);
  assert.ok(offer);
  const browser = await chromium.launch({executablePath:process.env.QA_BROWSER,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    const session = ()=>page.evaluate(()=>{const name=Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k));return name?JSON.parse(localStorage.getItem(name)):null;});
    const login = async (account, password=account.password) => {
      await page.getByLabel("Email").fill(account.email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button",{name:"Sign in",exact:true}).click();
    };
    const get = async (path, token) => fetch(api+"/api/v1"+path,{headers:token?{Authorization:"Bearer "+token}:{}});
    assert.equal((await get("/me")).status,401);
    assert.equal((await get("/orders")).status,401);
    await page.goto(site+"/products/"+product.slug);
    await page.getByRole("button",{name:/Add to cart/i}).first().click();
    await page.goto(site+"/cart");
    await page.getByRole("link",{name:/Sign in to checkout/}).waitFor();
    await page.reload();
    await page.getByRole("link",{name:/Sign in to checkout/}).click();
    await login(accounts[0],"invalid-fixture-password");
    await page.getByText("Invalid login credentials",{exact:false}).waitFor();
    assert.equal(await session(),null);
    await login(accounts[0]);
    await page.waitForURL(/\/cart$/);
    await page.getByRole("button",{name:"Review checkout"}).click();
    const first = await session();
    assert.equal(first.user.id,accounts[0].id);
    assert.equal((await get("/me",first.access_token)).status,200);
    const cart = await (await get("/cart",first.access_token)).json();
    assert.equal(cart.data.length,1);assert.equal(cart.data[0].offer_id,offer.id);assert.equal(cart.data[0].quantity,1);
    const confirm = page.getByRole("button",{name:"Confirm changed prices"});
    if(await confirm.isVisible())await confirm.click();
    await page.getByRole("button",{name:/Simulate payment/}).click();
    await page.waitForURL(/\/orders\//);
    const orderId=page.url().split("/").pop();
    await page.getByRole("button",{name:"Reveal key"}).waitFor();
    assert.equal((await get("/orders/"+orderId,first.access_token)).status,200);
    await page.goto(site+"/account");
    await page.getByRole("button",{name:"Sign out"}).click();
    await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor();
    assert.equal(await session(),null);
    await page.goto(site+"/orders/"+orderId);
    await page.getByRole("link",{name:"Sign in to view your orders"}).click();
    await login(accounts[1]);
    await page.waitForURL(/\/orders\//);
    await page.getByRole("alert").waitFor();
    const second=await session();
    assert.equal(second.user.id,accounts[1].id);
    assert.equal((await get("/orders/"+orderId,second.access_token)).status,404);
    assert.equal((await (await get("/orders",second.access_token)).json()).data.length,0);
    assert.equal((await (await get("/cart",second.access_token)).json()).data.length,0);
    assert.equal(await page.locator("code").count(),0);
    await page.goto(site+"/account");
    await page.getByRole("heading",{name:"My account"}).waitFor();
    // Invalidate only the second disposable account's actual provider session.
    const logout=await fetch(auth+"/auth/v1/logout?scope=global",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+second.access_token}});
    assert.ok(logout.ok);
    // Mark the cached expiry time past to trigger the SDK's real refresh request.
    await page.evaluate(()=>{const name=Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k));const value=JSON.parse(localStorage.getItem(name));value.expires_at=1;localStorage.setItem(name,JSON.stringify(value));});
    await page.reload();
    await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor();
    assert.equal(await session(),null);
    console.log("PASS actual hosted auth password rejection, successful sign-in, guest cart persistence/merge, checkout return, owner access, logout, switch, cross-account isolation and revoked session refresh");
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
