/* eslint-disable @typescript-eslint/no-require-imports */
// Intercepted browser acceptance only. Never contacts a live API or Auth provider.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const site = process.env.QA_SITE || "http://localhost:3210";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(site).hostname));
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6lWQAAAAASUVORK5CYII=", "base64");
const ref = process.env.QA_SUPABASE_REF || "mzdbwggbtricsghgyrgj";
async function run() {
 const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER, headless: true });
 try {
 for (const width of [320, 390, 768, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const user = { id: "80000000-0000-0000-0000-000000000001", aud: "authenticated", email: "media-fixture@example.test", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const payload = Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now()/1000)+3600, role: "authenticated" })).toString("base64url");
  const session = { access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.fixture`, refresh_token: "fixture", expires_at: Math.floor(Date.now()/1000)+3600, expires_in: 3600, token_type: "bearer", user };
  await page.addInitScript(({ref,session}) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session)), {ref,session});
  await page.route("**/auth/v1/**", route => route.fulfill({ json: user }));
  await page.route("https://res.cloudinary.com/**", route => route.fulfill({ contentType: "image/png", body: png }));
  const products = [], banners = []; let uploads = 0, fail = false;
  await page.route("**/api/v1/**", async route => {
   const request = route.request(), path = new URL(request.url()).pathname.replace("/api/v1", ""), method = request.method();
   if ((path === "/admin/media/images" && method === "POST") || path === "/admin/media/import") {
    if(path.endsWith('/import') && request.postDataJSON().url.includes('127.0.0.1')) return route.fulfill({status:422,json:{error:{message:'Use a public HTTPS image URL without credentials or redirects (port 443 only).'}}});
    uploads++; await new Promise(resolve => setTimeout(resolve, 600));
    return route.fulfill({ status: fail ? 502 : 201, json: fail ? {error:{message:"The image service could not complete the upload. Please try again."}} : {data:{url:`https://res.cloudinary.com/test-cloud/image/upload/v1/image-${uploads}.png`}} });
   }
   if(path === '/admin/media/images' && method === 'GET') return route.fulfill({json:{data:{assets:[{url:'https://res.cloudinary.com/test-cloud/image/upload/v1/library-cover.png',public_id:'keydistrict/covers/library-cover',width:200,height:280}],next_cursor:new URL(request.url()).searchParams.has('cursor')?'':'page2'}}});
   if(path==='/admin/offers') return route.fulfill({json:{data:[{id:'offer-1',product_id:'product-1',seller_id:'seller-1',product_title:'Media Fixture',product_artwork_url:products[0]?.artwork_url,seller_name:'Fixture Seller',price_cents:1000,active:true,eligible:true,available_quantity:3,allocated_quantity:0}]}});
   if(path==='/admin/sellers') return route.fulfill({json:{data:[{id:'seller-1',display_name:'Fixture Seller',active:true,rating_demo:null}]}});
   if(path==='/admin/orders') return route.fulfill({json:{data:[{id:'90000000-0000-0000-0000-000000000001',created_at:'2026-12-21T10:00:00Z',status:'PAID',total_cents:1000,currency:'EUR',items:[{id:'item-1',product_title:'Media Fixture',product_artwork_url:products[0]?.artwork_url,seller_name:'Fixture Seller',quantity:1,unit_price_cents:1000}]}],meta:{page:1,limit:25,total:1}}});
   if (path.startsWith("/admin/products") && method !== "GET") {
    const body = request.postDataJSON(); if (method === "POST") products.push({...body,id:"product-1",platform:"Steam",region:"Global"}); else Object.assign(products[0],body);
    return route.fulfill({json:{data:{id:"product-1"}}});
   }
   if (path === "/admin/home/banners" && method === "POST") { banners.push({...request.postDataJSON(),id:"banner-1"}); return route.fulfill({json:{data:{id:"banner-1"}}}); }
   const data = path === "/admin/check" ? {admin:true} : path === "/admin/classifications" ? {platforms:[{id:"p1",label:"Steam"}],regions:[{id:"r1",label:"Global"}]} : path === "/admin/products" ? products : path === "/admin/home/banners" ? banners : [];
   return route.fulfill({ json: {data} });
  });
  await page.goto(site+"/admin#products");
  await page.getByRole("button",{name:"Add product",exact:true}).click();
  await page.getByLabel("Product title",{exact:true}).fill("Media Fixture");
  await page.getByLabel("Storefront slug").fill("media-fixture");
  await page.locator('select[name="platform_id"]').selectOption("p1");
  await page.locator('select[name="region_id"]').selectOption("r1");
  await page.getByRole('button',{name:'Choose image',exact:true}).click();
  await page.getByRole('dialog',{name:'Choose product cover'}).waitFor();
  assert.equal(await page.evaluate(()=>document.querySelector('dialog').contains(document.activeElement)),true);
  const file=()=>page.locator('input[type="file"]');
  await file().setInputFiles({name:"bad.svg",mimeType:"image/svg+xml",buffer:Buffer.from("<svg/>")});
  await page.getByText("Choose a JPEG, PNG or WebP image.",{exact:true}).waitFor(); assert.equal(uploads,0);
  await file().setInputFiles({name:"too-big.png",mimeType:"image/png",buffer:Buffer.alloc(10*1024*1024+1)});
  await page.getByText("Choose an image no larger than 10 MiB.",{exact:true}).waitFor(); assert.equal(uploads,0);
  fail=true;await file().setInputFiles({name:"cover.png",mimeType:"image/png",buffer:png});
  await page.getByText("The image service could not complete the upload. Please try again.",{exact:true}).waitFor();
  fail=false;
  const transfer=await page.evaluateHandle(bytes=>{const data=new DataTransfer();data.items.add(new File([new Uint8Array(bytes)],'dropped.png',{type:'image/png'}));return data;},[...png]);
  await page.locator('.media-dropzone').dispatchEvent('drop',{dataTransfer:transfer});
  assert.equal(await page.getByRole("button",{name:"Create product",exact:true}).isDisabled(),true);
  await page.getByText("Image stored in Cloudinary. Choose Use image, then save your changes.",{exact:true}).waitFor();
  await page.getByRole('button',{name:'Use image',exact:true}).click();
  const firstURL=await page.locator('input[name="artwork_url"]').inputValue();
  await page.getByAltText("Product cover preview").waitFor();
  await page.waitForFunction(()=>document.querySelector('img[alt="Product cover preview"]')?.naturalWidth>0);
  await page.getByRole("button",{name:"Create product",exact:true}).click();
  await page.getByRole("button",{name:"Edit Media Fixture",exact:true}).waitFor();assert.equal(products[0].artwork_url,firstURL);
  await page.getByRole("button",{name:"Edit Media Fixture",exact:true}).click();
  await page.getByRole('button',{name:'Replace image',exact:true}).click();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.textContent==='Replace image');
  assert.equal(await page.getByRole('button',{name:'Replace image',exact:true}).evaluate(el=>el===document.activeElement),true);
  await page.getByRole('button',{name:'Replace image',exact:true}).click();
  await page.getByRole('button',{name:'Media library',exact:true}).click();
  await page.locator('.media-library-item').first().click();
  assert.equal(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  assert.equal(await page.locator('dialog').evaluate(el=>{const r=el.getBoundingClientRect();return Math.abs((r.left+r.right)/2-innerWidth/2)<2;}),true);
  require('node:fs').mkdirSync('.cache/media-selector-screenshots',{recursive:true});
  await page.screenshot({path:`.cache/media-selector-screenshots/library-${width}.png`});
  await page.getByRole('button',{name:'Load more images',exact:true}).click();
  await page.getByRole('button',{name:'Refresh library',exact:true}).waitFor();
  assert.equal(await page.locator('.media-library-item').count(),1);
  await page.getByRole('button',{name:'Cancel',exact:true}).last().click();
  assert.equal(await page.locator('input[name="artwork_url"]').inputValue(),firstURL);
  const uploadsBeforeLibrary=uploads;
  await page.getByRole('button',{name:'Replace image',exact:true}).click();
  await page.getByRole('button',{name:'Media library',exact:true}).click();
  await page.locator('.media-library-item').first().click();
  await page.getByRole('button',{name:'Use image',exact:true}).click();
  assert.equal(uploads,uploadsBeforeLibrary);
  const replacement=await page.locator('input[name="artwork_url"]').inputValue();assert.notEqual(firstURL,replacement);
  await page.getByRole("button",{name:"Save changes",exact:true}).click();
  await page.getByRole("button",{name:"Edit Media Fixture",exact:true}).waitFor();assert.equal(products[0].artwork_url,replacement);
  await page.getByRole('button',{name:'Edit Media Fixture',exact:true}).click();
  await page.getByRole('button',{name:'Replace image',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Remove image',exact:true}).click();
  await page.getByRole('button',{name:'Save changes',exact:true}).click();
  await page.getByRole('button',{name:'Edit Media Fixture',exact:true}).click();assert.equal(products[0].artwork_url,null);
  await page.getByRole('button',{name:'Choose image',exact:true}).click();
  await page.getByRole('button',{name:'Import from URL',exact:true}).click();
  await page.getByLabel('External HTTPS image URL').fill('https://127.0.0.1/image.png');
  await page.getByRole('button',{name:'Import image',exact:true}).click();
  await page.getByText('Use a public HTTPS image URL without credentials or redirects (port 443 only).',{exact:true}).waitFor();
  await page.getByLabel('External HTTPS image URL').fill('https://example.com/image.png');
  await page.getByRole('button',{name:'Import image',exact:true}).click();
  await page.getByText('Image stored in Cloudinary. Choose Use image, then save your changes.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Use image',exact:true}).click();await page.getByRole('button',{name:'Save changes',exact:true}).click();
  await page.getByRole('button',{name:'Edit Media Fixture',exact:true}).waitFor();assert.match(products[0].artwork_url,/res.cloudinary.com/);
  await page.getByRole("link",{name:"Homepage management",exact:true}).click();
  await page.getByRole("button",{name:"Add banner",exact:true}).click();
  await page.getByLabel("Title",{exact:true}).fill("Media Banner");await page.getByLabel("Storefront link",{exact:true}).fill("/products/media-fixture");
  await page.getByRole('button',{name:'Choose image',exact:true}).click();
  await file().setInputFiles({name:"banner.png",mimeType:"image/png",buffer:png});await page.getByText("Image stored in Cloudinary. Choose Use image, then save your changes.",{exact:true}).waitFor();
  await page.getByRole('button',{name:'Use image',exact:true}).click();
  await page.getByAltText("Banner image preview").waitFor();
  await page.getByRole("button",{name:"Create banner",exact:true}).click();await page.getByText("Media Banner",{exact:true}).waitFor();assert.match(banners[0].image_url,/res.cloudinary.com/);
  const uploadsBeforeInherited=uploads;
  for(const section of ['Offers','Digital key inventory','Orders']){
   await page.getByRole('navigation',{name:'Admin navigation'}).getByRole('link',{name:section,exact:true}).click();
   const alt=section==='Orders'?'Media Fixture current artwork':'Media Fixture artwork';
   await page.getByAltText(alt,{exact:true}).waitFor();assert.equal(await page.getByAltText(alt,{exact:true}).getAttribute('src'),products[0].artwork_url);
  }
  assert.equal(uploads,uploadsBeforeInherited);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.close();console.log(`PASS media create, replace, banner, validation, progress and retry at ${width}px`);
 }
 } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
