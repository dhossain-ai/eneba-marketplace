/* eslint-disable @typescript-eslint/no-require-imports */
// Read-only production/loopback measurement. Requires an external playwright-core installation.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const site = process.env.QA_SITE || 'https://keydistrict.vercel.app';
if (!['keydistrict.vercel.app', 'localhost', '127.0.0.1'].includes(new URL(site).hostname)) throw Error('Unsupported measurement host');
const output = process.env.QA_REPORT || '.cache/performance-before.json';
(async () => {
 const browser = await chromium.launch({ executablePath: process.env.QA_BROWSER, headless: true });
 const runs = [];
 try {
  for (const width of [390, 1440]) {
   const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
   const page = await context.newPage();
   const cdp = await context.newCDPSession(page);
   // Fixed mobile lab profile; desktop uses the available connection/CPU.
   if (width === 390) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline:false, latency:150, downloadThroughput:200000, uploadThroughput:93750 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate:4 });
   }
   await page.addInitScript(() => {
    window.__lcp = [];
    new PerformanceObserver(list => { for (const e of list.getEntries()) window.__lcp.push({time:e.startTime,size:e.size,url:e.url,element:e.element?.tagName}); }).observe({type:'largest-contentful-paint',buffered:true});
   });
   for (let visit = 0; visit < 2; visit++) {
    const network = new Map();
    await cdp.send('Network.enable');
    const started = e => { if (!e.request.url.startsWith('http')) return; network.set(e.requestId,{url:e.request.url,type:e.type,start:e.timestamp,initiator:e.initiator.type}); };
    const responded = e => {const r=network.get(e.requestId);if(r)Object.assign(r,{status:e.response.status,mime:e.response.mimeType,ttfbMs:(e.timestamp-r.start)*1000,cacheControl:e.response.headers['cache-control']||e.response.headers['Cache-Control'],diskCache:e.response.fromDiskCache||false});};
    const ended = e => {const r=network.get(e.requestId);if(r)Object.assign(r,{bytes:e.encodedDataLength,durationMs:(e.timestamp-r.start)*1000});};
    cdp.on('Network.requestWillBeSent',started);cdp.on('Network.responseReceived',responded);cdp.on('Network.loadingFinished',ended);
    await page.goto(site, {waitUntil:'domcontentloaded',timeout:120000});
    await page.locator('.promo-panel').first().waitFor({timeout:120000});
    await page.locator('.product-card').first().waitFor({timeout:120000});
    // Capture late candidate paints without scrolling or interacting with the page.
    await page.waitForTimeout(8000);
    const perf=await page.evaluate(()=>({lcp:window.__lcp.at(-1),navigation:performance.getEntriesByType('navigation').map(n=>({ttfbMs:n.responseStart,domContentLoadedMs:n.domContentLoadedEventEnd,loadMs:n.loadEventEnd})),resources:performance.getEntriesByType('resource').map(r=>({url:r.name,start:r.startTime,duration:r.duration,bytes:r.transferSize,initiator:r.initiatorType}))}));
    const requests=[...network.values()];const images=requests.filter(r=>r.type==='Image');const api=requests.filter(r=>r.url.includes('/api/v1/home/'));
    const run={width,visit,profile:width===390?'150ms RTT, 1.6Mbps down, 4x CPU, DPR1':'unthrottled, DPR1',...perf,requests,images,api,totalImageBytes:images.reduce((s,r)=>s+(r.bytes||0),0)};runs.push(run);
    console.log(JSON.stringify({width,visit,lcpMs:run.lcp?.time,lcpUrl:run.lcp?.url,imageBytes:run.totalImageBytes,api:api.map(r=>({path:new URL(r.url).pathname,ttfbMs:r.ttfbMs,cacheControl:r.cacheControl}))}));
    cdp.off('Network.requestWillBeSent',started);cdp.off('Network.responseReceived',responded);cdp.off('Network.loadingFinished',ended);
   }
   await context.close();
  }
  fs.mkdirSync('.cache',{recursive:true});fs.writeFileSync(output,JSON.stringify({site,capturedAt:new Date().toISOString(),runs},null,2));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
