/* eslint-disable @typescript-eslint/no-require-imports */
// Isolated loopback API for server-rendered homepage/ISR acceptance. No database or hosted auth.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const products = JSON.parse(fs.readFileSync(path.join(__dirname, "phase7b/products7b.json")));
const originalBanners = JSON.parse(fs.readFileSync(path.join(__dirname, "phase7b/banners7b.json")));
let state = { version: 1, fail: "", empty: "", delay: 0 };
const calls = [];
http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/qa/control") {
    if (req.method === "POST") {
      let body = ""; for await (const chunk of req) body += chunk;
      state = { ...state, ...JSON.parse(body) };
    }
    res.end(JSON.stringify({ state, calls })); return;
  }
  calls.push({ path: url.pathname, authorization: req.headers.authorization || null, cookie: req.headers.cookie || null, time: Date.now() });
  const section = url.pathname.split("/").at(-1);
  if (state.delay) await new Promise(resolve => setTimeout(resolve, state.delay));
  if (state.fail === section) { res.statusCode = 503; res.end(JSON.stringify({ error: "Fixture failure" })); return; }
  let data;
  if (section === "banners") data = originalBanners.slice(0, state.bannerCount ?? originalBanners.length).map((banner, index) => ({ ...banner, title: index === 0 ? `Promotion version ${state.version}` : banner.title }));
  else if (section === "best-sellers" || section === "deals") data = products.slice(0, 6).map((product, index) => ({ ...product, artwork_url: index === 0 ? "https://res.cloudinary.com/demo/image/upload/fl_original/v1/keydistrict/covers/example.webp" : product.artwork_url }));
  else if (section === "facets") data = { platforms: [], regions: [] };
  else if (section === "products") data = products;
  else { res.statusCode = 404; res.end("{}"); return; }
  if (state.empty === section) data = [];
  res.end(JSON.stringify({ data, meta: { total: products.length } }));
}).listen(3330, "127.0.0.1", () => console.log("Loopback homepage fixture listening on 3330"));
