import {test} from "node:test";
import assert from "node:assert/strict";
import {addItem,cartCount,parseCart,subtotal} from "../app/cart-logic.ts";
test("cart adds different sellers, increments repeated offers and survives serialization",()=>{let cart=addItem([],"game","seller-one");cart=addItem(cart,"game","seller-two");cart=addItem(cart,"game","seller-one");assert.deepEqual(parseCart(JSON.stringify(cart)),cart);assert.equal(cartCount(cart),3);assert.equal(cart[0].quantity,2)});
test("quantity update and removal affect count and totals",()=>{let cart=addItem(addItem([],"game","one"),"game","two");cart=cart.map(i=>i.offerId==="one"?{...i,quantity:3}:i);assert.equal(cartCount(cart),4);assert.equal(subtotal(cart.map(i=>({item:i,offer:{price_cents:500,available_quantity:5}}))),2000);cart=cart.filter(i=>i.offerId!=="one");assert.equal(cartCount(cart),1)});
test("subtotal uses current prices and excludes insufficient or missing inventory",()=>{const item={slug:"game",offerId:"one",quantity:2};assert.equal(subtotal([{item,offer:{price_cents:700,available_quantity:2}}]),1400);assert.equal(subtotal([{item,offer:{price_cents:900,available_quantity:2}}]),1800);assert.equal(subtotal([{item,offer:{price_cents:900,available_quantity:1}},{item,offer:null}]),0)});
test("invalid storage is ignored and quantities capped",()=>{assert.deepEqual(parseCart("bad"),[]);assert.deepEqual(parseCart('[null,{"slug":"a","offerId":"b","quantity":2}]'),[{slug:"a",offerId:"b",quantity:2}]);assert.equal(addItem([{slug:"a",offerId:"b",quantity:99}],"a","b")[0].quantity,99)});
test("guest cart preserves the price seen at the time of selection",()=>{const cart=addItem([],"game","offer",1299);assert.equal(parseCart(JSON.stringify(cart))[0].seenPriceCents,1299);assert.equal(addItem(cart,"game","offer",1499)[0].seenPriceCents,1299)});

test("guest subtotal waits for the current snapshot including quantity edits", async () => {
  const { guestResolutionReady } = await import("../app/cart-logic.ts");
  const guest = addItem([], "game", "offer", 1799);
  assert.equal(guestResolutionReady(true, []), false);
  assert.equal(guestResolutionReady(false, guest), false);
  assert.equal(guestResolutionReady(false, guest, guest), true);
  assert.equal(guestResolutionReady(false, addItem(guest, "game", "offer"), guest), false);
  assert.equal(guestResolutionReady(false, [], guest), true);
});
