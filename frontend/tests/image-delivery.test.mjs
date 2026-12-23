import test from "node:test";
import assert from "node:assert/strict";
import { cloudinaryImageUrl, isCloudinaryImage } from "../app/image-delivery.ts";

test("responsive delivery keeps the version and public ID while replacing original-byte delivery", () => {
  const source = "https://res.cloudinary.com/demo/image/upload/fl_original/v123/keydistrict/covers/game.webp";
  assert.equal(cloudinaryImageUrl(source, 320), "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_320/v123/keydistrict/covers/game.webp");
  assert.equal(isCloudinaryImage(source), true);
  assert.match(cloudinaryImageUrl(source, 4000), /w_1920\//);
  assert.match(cloudinaryImageUrl(source, 1), /w_160\//);
});

test("local, unrelated, signed and already transformed sources retain their original delivery", () => {
  for (const source of ["/covers/game.svg", "https://example.test/cover.png", "https://res.cloudinary.com.evil.test/demo/image/upload/v1/keydistrict/covers/a.png", "https://res.cloudinary.com/demo/image/upload/c_crop/v1/keydistrict/covers/a.png", "https://res.cloudinary.com/demo/image/upload/v1/unrelated/a.png", "https://res.cloudinary.com/demo/image/upload/v1/keydistrict/covers/a.png?signature=demo"]) {
    assert.equal(isCloudinaryImage(source), false);
    assert.equal(cloudinaryImageUrl(source, 320), source);
  }
});
