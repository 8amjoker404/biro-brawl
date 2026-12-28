import test from "node:test";
import assert from "node:assert/strict";
import { autoGraphics } from "../src/game/graphics.js";

test("Auto lowers resolution under sustained frame pressure, then recovers gradually", () => {
  const g = autoGraphics();
  let now = 0;
  const run = (count, delta) => {
    for (let i = 0; i < count; i++) g.sample(now += delta);
  };
  const auto = () => g.settings("Auto", true, 2);
  assert.equal(auto().density, 1.15);
  run(21, 34);
  assert.deepEqual(auto(), {density:0.95,low:false});
  run(20, 34);
  assert.deepEqual(auto(), {density:0.85,low:true});
  run(44, 16);
  assert.equal(auto().low, true);
  run(300, 16);
  assert.equal(auto().density, 1.15);
});

test("Auto ignores idle time, respects pixel ratio and leaves fixed settings alone", () => {
  const g = autoGraphics();
  for (let n = 0; n < 10; n++) g.sample(n * 1000);
  assert.equal(g.settings("Auto",false,2).density,1.6);
  assert.equal(g.settings("Auto",false,1).density,1);
  g.reset();
  for (let n = 0; n < 60; n++) g.sample(n * 50);
  assert.deepEqual(g.settings("High",true,2),{density:1.6,low:false});
  assert.deepEqual(g.settings("Low",false,2),{density:0.85,low:true});
});
