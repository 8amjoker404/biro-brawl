import { test } from "node:test";
import assert from "node:assert/strict";
import {
  modes,
  start,
  choose,
  legal,
  playTurn,
} from "../src/game/competition.js";
for (const [mode, [title]] of modes.entries())
  test(title, () => {
    let s = start({ mode, kit: [0, 1, 2], level: 0, seed: 2026 });
    let seed = 123;
    const rng = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    while (s.winner === null && s.serial < 245) {
      const shot = choose(s, s.turn, s.turn % 4, rng);
      assert.ok(legal(s, shot));
      const { state, frames } = playTurn(s, shot);
      assert.ok(frames.length < 300);
      assert.equal(state.serial, s.serial + 1);
      s = state;
    }
    assert.notEqual(s.winner, null);
    assert.equal(legal(s, { index: 0, power: 1, angle: 0, offset: 0 }), false);
    console.log(title, s.serial, s.score);
  });
