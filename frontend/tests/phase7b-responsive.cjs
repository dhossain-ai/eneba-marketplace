/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = process.env.PHASE7B_FIXTURES || path.join(__dirname,"fixtures/phase7b");
const products = JSON.parse(fs.readFileSync(path.join(fixture,'products7b.json'),'utf8'));
const banners = JSON.parse(fs.readFileSync(path.join(fixture,'banners7b.json'),'utf8'));
const sections = JSON.parse(fs.readFileSync(path.join(fixture,'sections7b.json'),'utf8'));
const out = path.resolve('docs/screenshots/phase7b');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser = await chromium.launch({executablePath:process.env.QA_BROWSER});
 try {
 for(const width of [390,768,1440]) {
  const context = await browser.newContext({viewport:{width,height:900},hasTouch:width<901});
  const page = await context.newPage();
  let errors=[]; let brokenArtwork=false; page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/api/v1/**',async route=>{
   assert.equal(route.request().method(),'GET');
   const url=new URL(route.request().url()); const p=url.pathname;
   let data;
   if(p.endsWith('/home/banners')) data=banners;
   else if(p.includes('/home/')) data=sections.filter(s=>s.section===p.split('/').pop().replace('-','_')).map(s=>products.find(x=>x.slug===s.slug));
   else if(p.endsWith('/facets')) data={platforms:[],regions:[]};
   else if(p.endsWith('/products')) data=products;
   else return route.abort();
   await new Promise(r=>setTimeout(r,350));
   if(brokenArtwork && p.endsWith('/home/best-sellers')) data=data.map((item,index)=>index===0?{...item,artwork_url:'/covers/missing.webp'}:item);
   await route.fulfill({json:{data,meta:{total:products.length}},headers:{'access-control-allow-origin':'*'}});
  });
  await page.goto('http://localhost:3118');
  await page.getByRole('status',{name:'Loading Best sellers'}).waitFor();
  await page.locator('.promo-panel').first().waitFor();
  await page.locator('.product-card').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('.product-card img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  const first=page.locator('.promo-panel').first(),second=page.locator('.promo-panel').nth(1);
  await page.getByRole('button',{name:'Next promotion'}).click();
  await page.waitForTimeout(500);
  assert.match(await second.getAttribute('class'),/is-active/);
  if(width===1440) assert((await second.boundingBox()).width>(await first.boundingBox()).width);
  else assert(await page.locator('.promo-strip').evaluate(e=>e.scrollLeft)>0);
  await page.getByRole('button',{name:'Previous promotion'}).focus();
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500);
  assert.match(await first.getAttribute('class'),/is-active/);
  if(width===390){
   const cdp=await context.newCDPSession(page);const r=await first.boundingBox();const y=Math.round(r.y+100);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:330,y}]});
   for(const x of [280,220,150,80,40]) {await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});await page.waitForTimeout(35);}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(600);
   assert.match(await second.getAttribute('class'),/is-active/);
   await page.getByRole('button',{name:'Previous promotion'}).click();await page.waitForTimeout(500);
  }
  for(const card of await page.locator('.product-card').all()){
   const slug=(await card.getAttribute('href')).split('/').pop();const p=products.find(x=>x.slug===slug);
   const image=card.locator('img');assert(await image.evaluate(i=>i.naturalWidth>0));
   const cover=await card.locator('.cover').boundingBox();assert(Math.abs(cover.width/cover.height-5/7)<.01);
   if(p.from_price_cents!==null){assert.equal(await card.locator('.price strong').innerText(),new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(p.from_price_cents/100));}
   const discount=p.from_price_cents!==null&&p.reference_price_cents>p.from_price_cents?Math.round((p.reference_price_cents-p.from_price_cents)*100/p.reference_price_cents):0;
   assert.equal(await card.locator('.discount').count(),discount>0?1:0);
   if(discount>0) assert.equal(await card.locator('.discount').innerText(),`−${discount}%`);
  }
  const rows=await page.locator('.product-card').evaluateAll(cards=>cards.map(c=>({top:c.offsetTop,height:c.offsetHeight})));
  for(const row of rows) assert(rows.filter(r=>r.top===row.top).every(r=>r.height===row.height));
  await page.screenshot({path:path.join(out,`home-${width}.png`),fullPage:true});
  await page.goto('http://localhost:3118/products');await page.locator('.product-card').first().waitFor();await page.locator('.product-card img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await page.screenshot({path:path.join(out,`catalog-${width}.png`),fullPage:true});
  await page.locator('.product-card').first().focus();await page.waitForTimeout(300);
  assert.equal(await page.locator('.card-reveal').first().evaluate(e=>getComputedStyle(e).opacity),'1');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert(parseFloat(await page.locator('.product-card').first().evaluate(e=>getComputedStyle(e).transitionDuration))<.001);
  brokenArtwork=true;
  await page.goto('http://localhost:3118');
  await page.locator('.product-card img').first().scrollIntoViewIfNeeded();
  await page.locator('.product-card img').first().evaluate(i=>i.decode().catch(()=>{}));
  await page.locator('.product-card img[src$="/covers/catalog-demo.svg"]').first().waitFor({timeout:5000});
  assert.deepEqual(errors,[]);console.log(`PASS ${width}: home/catalog, artwork, prices, controls, focus, overflow`);
  await context.close();
 }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});



