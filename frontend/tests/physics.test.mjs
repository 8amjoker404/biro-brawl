import test from "node:test";
import assert from "node:assert/strict";
import Matter from "matter-js";
import { round, impulse, shoot } from "../src/game/physics.js";
test("grip position changes spin and launch speed", () => {
  const [p] = round(0, 0, 0).pens;
  const flick = (offset, power = 1) => impulse(p, -Math.PI / 2, power, offset);
  assert.ok(!flick(0).spin);
  assert.equal(flick(-70).spin, -flick(70).spin);
  assert.ok(Math.abs(flick(70).y) < Math.abs(flick(0).y));
  assert.ok(Math.abs(flick(0, 0.5).y) < Math.abs(flick(0).y) / 2);
});
test("full center opening hits without an instant knockout", () => {
  const s = round(0, 0, 0);
  shoot(s, impulse(s.pens[0], -Math.PI / 2, 1, 0));
  for (let i = 0; i < 300; i++) Matter.Engine.update(s.engine, 1000 / 120);
  assert.ok(s.pens[1].position.y < 140);
  for (const p of s.pens) assert.ok(p.position.y > 0 && p.position.y < 600);
});
test("Midnight resists spin while Ice Blue travels farther", () => {
  const results = [4, 5, 6].map((id) => {
    const s = round(0, 0, 0, [id, 0]);
    const pen = s.pens[0];
    const spin = Math.abs(impulse(pen, -Math.PI / 2, 1, 65).spin);
    shoot(s, impulse(pen, -Math.PI / 2, 0.42, 0));
    for (let i = 0; i < 250; i++) Matter.Engine.update(s.engine, 1000 / 120);
    return { spin, travel: 420 - pen.position.y };
  });
  assert.ok(results[1].spin < results[0].spin);
  assert.ok(results[2].travel > results[0].travel);
});
import { exhibition } from "../src/game/exhibition.js";
import { planShot } from "../src/game/rivals.js";
test("menu exhibition cycles through fresh matches independently", () => {
  const a = exhibition(),
    b = exhibition();
  const origin = b(0);
  for (let i = 0; i < 240; i++) a(0.1);
  assert.ok(a(0).series > 0);
  assert.deepEqual(b(0), origin);
});
test("ranked opponents have distinct contact points and strength", () => {
  const shot = (rank) =>
    planShot({ x: 0, y: 120 }, { x: 0, y: 0 }, 2, rank, () => 0.5);
  assert.ok(shot(2)[0] > shot(1)[0]);
  assert.ok(shot(4)[2] < shot(5)[2]);
});
