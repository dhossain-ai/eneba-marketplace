import test from "node:test";
import assert from "node:assert/strict";
import { homeSection } from "../app/home-data.ts";

test("homepage cache requests are public-only and failures remain independent", async () => {
  const original = globalThis.fetch;
  try {
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      return url.endsWith("/banners") ? Response.json({ data: [{ id: "banner" }] }) : new Response("Unavailable", { status: 503 });
    };
    assert.deepEqual(await homeSection("banners"), { data: [{ id: "banner" }], error: false });
    assert.deepEqual(await homeSection("deals"), { data: [], error: true });
    for (const { url, options } of calls) {
      assert.match(url, /\/api\/v1\/home\/(banners|deals)$/);
      assert.equal(options.credentials, "omit");
      assert.equal(options.headers, undefined);
      assert.equal(options.next.revalidate, 30);
    }
    globalThis.fetch = async () => Response.json({ data: "bad response" });
    assert.equal((await homeSection("banners")).error, true);
    globalThis.fetch = async () => { throw Error("Network down"); };
    assert.equal((await homeSection("banners")).error, true);
  } finally { globalThis.fetch = original; }
});
