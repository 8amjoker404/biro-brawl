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
    impacts = [];
  for (let n = 0; n < 120; n++) {
    fall(p);
    if (p.impact) impacts.push(p.impact);
  }
  assert.ok(impacts.length >= 2 && impacts[0] > impacts[1]);
  assert.ok(p.landed);
  assert.equal(p.pitch, 0);
  assert.equal(p.drop, 394 + p.spec.width / 2);
});

test("compound contact surfaces follow every model and shifted balance point", () => {
  for (const { id } of models)
    for (const weight of [-1, 0, 1]) {
      const p = round(0, 0, 0, [id, 0], 0, { weight, wrap: true }).pens[0];
      const longitudinal = p.parts
        .slice(1)
        .flatMap((part) =>
          part.vertices.map(
            (v) =>
              (v.x - p.position.x) * Math.cos(p.angle) +
              (v.y - p.position.y) * Math.sin(p.angle) +
              p.spec.balance,
          ),
        );
      assert.ok(Math.abs(Math.min(...longitudinal) + p.spec.length / 2) < 1e-6);
      assert.ok(Math.abs(Math.max(...longitudinal) - p.spec.length / 2) < 1e-6);
    }
});
