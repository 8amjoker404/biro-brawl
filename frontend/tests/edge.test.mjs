import test from "node:test";
import assert from "node:assert/strict";
import Matter from "matter-js";
import { desk, edgeInfo, fall, round, unsupported } from "../src/game/physics.js";
import { playTurn, start } from "../src/game/competition.js";
import { tune } from "../src/data/pens.js";

const right = 300 + desk.width / 2 - desk.rimRadius;
const bottom = 300 + desk.depth / 2 - desk.rimRadius;

test("the flat surface ends at the rounded lip on all four sides", () => {
  for (const sign of [-1, 1]) {
    for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
      for (const [x, y] of [[right - 300, 0], [0, bottom - 300]]) {
        const pose = { spec: tune(0), angle, x: 300 + sign * x, y: 300 + sign * y };
        assert.ok(unsupported(pose));
        assert.ok(!edgeInfo(pose).available);
        assert.ok(!unsupported({ ...pose, x: pose.x - sign, y: pose.y - sign }));
      }
    }
  }
});

test("moving the weight changes stability at the same barrel location", () => {
  for (const weight of [-1, 1]) {
    const spec = tune(0, { weight });
    const pose = { spec, angle: 0, x: right + 2 + spec.balance, y: 300 };
    assert.ok(edgeInfo(pose).support < 0.5);
    assert.equal(unsupported(pose), weight === 1);
    const body = round(0, 0, 0, [0], 0, { weight }, [pose]).pens[0];
    assert.equal(unsupported(body), unsupported(pose));
  }
});

test("a slow tip, sideways roll and corner fall all clear the desk and land", () => {
  for (const [y, angle] of [[300, 0], [300, Math.PI / 2], [bottom + 0.1, Math.PI / 4]]) {
    const x = right + 0.1;
    const { engine, pens: [p] } = round(0, 0, 0, [0], 0, {}, [{ x, y, angle }]);
    fall(p);
    assert.deepEqual(p.position, { x, y });
    if (angle === Math.PI / 2) {
      assert.ok(Math.abs(p.pitch) < 1e-10);
      assert.ok(Math.abs(p.roll) > 0);
    } else assert.ok(p.pitch < 0);
    for (let i = 0; i < 240 && !p.landed; i++) {
      for (let j = 0; j < 2; j++) Matter.Engine.update(engine, 1000 / 120);
      fall(p);
    }
    assert.ok(p.landed);
    assert.ok(p.position.x > right + desk.rimRadius);
    if (y > bottom) assert.ok(p.position.y > bottom + desk.rimRadius);
  }
});

test("a barrel rolling onto the lip is out, except inside the First Blood cage", () => {
  for (const firstBlood of [false, true]) {
    const s = start({ firstBlood, mode: firstBlood ? 8 : 0 });
    Object.assign(s.pieces[0], { x: right - 1, y: 300, angle: Math.PI / 2 });
    const out = playTurn(s, { index: 0, power: 0.1, angle: 0, offset: 0 });
    assert.equal(out.roundWinner, firstBlood ? null : 1);
    assert.equal(out.events.filter(e => e.type === "out").length, firstBlood ? 0 : 1);
    assert.equal(out.events.some(e => e.type === "floor"), !firstBlood);
  }
});
