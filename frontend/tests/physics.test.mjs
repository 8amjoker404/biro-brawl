import test from "node:test";
import assert from "node:assert/strict";
import Matter from "matter-js";
import { round, impulse, shoot, forceResponse, flickPower } from "../src/game/physics.js";
test("full flick travel reaches 100% normalized force", () => {
  assert.equal(flickPower(3, 1440, 900), 0);
  assert.equal(flickPower(112, 1440, 900), 1);
  assert.equal(forceResponse(1), 1);
  const kick = impulse(round(0,0,0).pens[0], -Math.PI / 2, 1, 40);
  assert.ok(Math.abs(kick.y / -14.375303511429845 - 0.9604) < 1e-10);
});
test("grip position changes spin and launch speed", () => {
  const [p] = round(0, 0, 0).pens;
  const flick = (offset, power = 1) => impulse(p, -Math.PI / 2, power, offset);
  assert.ok(!flick(0).spin);
  assert.equal(flick(-70).spin, -flick(70).spin);
  assert.ok(Math.abs(flick(70).y) < Math.abs(flick(0).y));
  const half = Math.abs(flick(0, 0.5).y) / Math.abs(flick(0).y);
  assert.ok(half > 0.5 && half < 0.6);
});
test("half-power centre opening makes contact and both pens stay on the desk", () => {
  const s = round(0, 0, 0);
  let contact = false;
  Matter.Events.on(s.engine, "collisionStart", () => { contact = true; });
  shoot(s, impulse(s.pens[0], -Math.PI / 2, 0.5, 0));
  for (let i = 0; i < 180; i++) Matter.Engine.update(s.engine, 1000 / 120);
  const travel = 420 - s.pens[0].position.y;
  assert.ok(travel > 225 && travel < 240);
  assert.ok(contact);
  assert.ok(Math.abs(s.pens[1].position.y - 170.13) < 1);
  for (const p of s.pens) assert.ok(p.speed < 0.22);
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

import { planShot } from "../src/game/rivals.js";
test("ranked opponents have distinct contact points and strength", () => {
  const shot = (rank) =>
    planShot({ x: 0, y: 120 }, { x: 0, y: 0 }, 2, rank, () => 0.5);
  assert.ok(shot(2)[0] > shot(1)[0]);
  assert.ok(shot(4)[2] < shot(5)[2]);
});
import { venues } from "../src/data/venues.js";
test("identical 50% shots travel less with each increase in resistance", () => {
  const measurements = venues
    .map(({ name, drag }, id) => {
      const s = round(0, 0, 0, [], id);
      const p = s.pens[0];
      shoot(s, impulse(p, -Math.PI / 2, 0.5, 0));
      for (let i = 0; i < 800 && p.speed > 0.22; i++)
        Matter.Engine.update(s.engine, 1000 / 120);
      return { name, drag, distance: 420 - p.position.y };
    })
    .sort((a, b) => a.drag - b.drag);
  console.table(measurements);
  for (let i = 1; i < measurements.length; i++)
    assert.ok(measurements[i].distance < measurements[i - 1].distance);
});

import { fall } from "../src/game/physics.js";
test("glancing flicks lose speed and opposite edges tip opposite ends", () => {
  const [p, q] = round(0, 0, 0).pens;
  assert.ok(
    Math.hypot(...Object.values(impulse(p, p.angle, 1, 0))) <
      Math.abs(impulse(p, p.angle + Math.PI / 2, 1, 0).y),
  );
  for (const [body, x] of [
    [p, 781],
    [q, -181],
  ]) {
    Matter.Body.setPosition(body, { x, y: 300 });
    fall(body);
    assert.ok(body.pitch * (x - 300) < 0);
    assert.equal(body.velocity.x, 0);
  }
});

test("quarter power repositions and settles within 0.75 seconds on classroom wood", () => {
  const s = round(0, 0, 0),
    p = s.pens[0];
  shoot(s, impulse(p, -Math.PI / 2, 0.25, 0));
  for (let i = 0; i < 90; i++) Matter.Engine.update(s.engine, 1000 / 120);
  assert.ok(p.speed < 0.22);
  assert.ok(420 - p.position.y > 65 && 420 - p.position.y < 90);
});

import { fixedClock } from "../src/game/clock.js";
test("same contact and spin at 30, 60, 90 and 144 Hz", () => {
  function replay(rate) {
    const s = round(0, 0, 0, [0, 4]);
    shoot(s, impulse(s.pens[0], -Math.PI / 2, 1, 17));
    const advance = fixedClock(0);
    for (let frame = 1; frame <= rate; frame++)
      advance((frame * 1000) / rate, () => {
        for (let j = 0; j < 2; j++) Matter.Engine.update(s.engine, 1000 / 120);
      });
    return s.pens.map((p) => [p.position.x, p.position.y, p.angle, p.roll]);
  }
  for (const hz of [30, 90, 144]) assert.deepEqual(replay(hz), replay(60));
});
