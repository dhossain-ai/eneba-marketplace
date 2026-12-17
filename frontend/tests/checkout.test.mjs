import {test} from "node:test";
import assert from "node:assert/strict";
import {purchaseAttempt,restoreAttempt} from "../app/checkout.ts";

test("interrupted checkout restores the same key and accepted snapshot",()=>{
  const lines=[{offer_id:"a",quantity:2,price_cents:199}];
  const attempt=purchaseAttempt(lines,false);
  const stored=JSON.stringify(attempt);
  lines[0].price_cents=399;
  const retry=restoreAttempt(stored);
  assert.deepEqual(retry,attempt);
  assert.equal(retry.body.items[0].accepted_unit_price_cents,199);
  assert.notEqual(purchaseAttempt(lines,false).key,retry.key);
});

test("decline survives reload and corrupt data cannot become a purchase",()=>{
  const attempt=purchaseAttempt([{offer_id:"b",quantity:1,price_cents:100}],true);
  assert.equal(restoreAttempt(JSON.stringify(attempt)).body.simulate_failure,true);
  assert.equal(restoreAttempt(null),null);
  assert.throws(()=>restoreAttempt('{"key":"x"}'));
});
