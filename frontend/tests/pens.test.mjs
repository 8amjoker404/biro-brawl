import test from "node:test";
import assert from "node:assert/strict";
import { models, tune } from "../src/data/pens.js";
import { round, fall, outside, impulse } from "../src/game/physics.js";
test("32 models have distinct geometry and physics", () => {
  assert.equal(models.length, 32);
  const dimensions = new Set();
  for (const p of models) {
    const s = round(0, 0, 0, [p.id, 0]),
      b = s.pens[0];
    dimensions.add([p.length, p.width, p.style].join("/"));
    assert.equal(b.mass, p.mass);
    assert.equal(b.inertia, tune(p.id).inertia);
    assert.ok(Number.isFinite(impulse(b, 1, 0.6, 25).spin));
    const mod = tune(p.id, { weight: 1, wrap: true });
    assert.ok(
      mod.balance > p.balance && mod.inertia > b.inertia && mod.grip > p.grip,
    );
  }
  assert.equal(dimensions.size, 32);
});
test("all four edges and two floor bounces", () => {
  for (const [x, y] of [
    [-181, 300],
    [781, 300],
    [300, 29],
    [300, 571],
  ])
    assert.ok(outside({ x, y }));
  assert.ok(!outside({ x: 765, y: 40 }));
  const p = round(0, 0, 0).pens[0],
    heights = [];
  for (let n = 0; n < 78; n++) {
    fall(p);
    heights.push(p.drop);
  }
  assert.ok(heights[42] > heights[50] && heights[61] > heights[65]);
  assert.equal(p.pitch, 0);
  assert.equal(p.drop, 401);
});
