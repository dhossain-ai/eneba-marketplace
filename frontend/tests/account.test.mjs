import { test } from "node:test";
import assert from "node:assert/strict";
import { hasNextPage, safeReturnPath } from "../app/account-navigation.ts";

test("return destinations remain on the local site", () => {
  assert.equal(safeReturnPath("/orders/abc?view=keys"), "/orders/abc?view=keys");
  for (const path of [null, "https://evil.example", "//evil.example", "/\\evil.example", "/\nevil.example"]) assert.equal(safeReturnPath(path), "/account");
});
test("pagination uses the server total at exact boundaries", () => {
  assert.equal(hasNextPage(1, 12, 0), false);
  assert.equal(hasNextPage(1, 12, 12), false);
  assert.equal(hasNextPage(1, 12, 13), true);
  assert.equal(hasNextPage(2, 12, 24), false);
  assert.equal(hasNextPage(2, 12, 25), true);
});
