/* eslint-disable @typescript-eslint/no-require-imports */
// Run with the loopback fixture and a production Next build. Uses real 30-second ISR windows.
const assert = require("node:assert/strict");
const site = process.env.QA_SITE || "http://localhost:3221";
const api = process.env.QA_API || "http://127.0.0.1:3330";
for (const url of [site, api]) assert.ok(["localhost", "127.0.0.1"].includes(new URL(url).hostname));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const control = body => fetch(api + "/qa/control", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
async function until(predicate) {
  await sleep(31000);
  for (let attempt = 0; attempt < 35; attempt++) {
    const r = await fetch(site); const html = (await r.text()).replace(/<!--.*?-->/g, "");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("cache-control"), /s-maxage=30/);
    if (predicate(html)) return html;
    await sleep(1000);
  }
  throw Error("ISR did not propagate fixture state within the acceptance window");
}
(async () => {
  await fetch(site);
  await control({ version: 101, bannerCount: 1, empty: "best-sellers", fail: "deals" });
  const partial = await until(html => html.includes("Promotion version 101") && html.includes("No best sellers are available right now."));
  assert.ok(!partial.includes('aria-label="Next promotion"'), "Single banner has unnecessary rotation controls");
  assert.ok(partial.includes("Deals are unavailable") || partial.includes('class="product-card"'), "Deals must show an error or the previously cached public content");
  console.log("PASS ISR single banner, legitimate empty section, independent origin failure");
  await control({ version: 102, bannerCount: 0, empty: "", fail: "" });
  const empty = await until(html => html.includes("No promotions are available right now."));
  assert.ok(empty.includes('class="product-card"'));
  console.log("PASS empty promotions and recovered product content");
  await control({ version: 103, bannerCount: 2, empty: "", fail: "" });
  await until(html => html.includes("Promotion version 103") && html.includes('aria-label="Next promotion"'));
  console.log("PASS public cache recovery to both banners");
})().catch(error => { console.error(error); process.exitCode = 1; });
