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

test("Classic Duel needs two knockouts and keeps both pens across rounds", () => {
  for (const kit of [[0], [4]]) {
    let state = start({ mode: 0, kit });
    const ids = state.pieces.map(p => p.id);
    assert.notEqual(ids[0], ids[1]);
    for (let i = 0; i < 20; i++) {
      const index = state.turn;
      const out = playTurn(state, { index, offset: 0, power: 0.1, angle: i % 4 < 2 ? 0 : Math.PI });
      assert.deepEqual(out.state.score, [0, 0]);
      assert.equal(out.roundWinner, null);
      state = out.state;
    }
    for (let round = 1; round <= 2; round++) {
      const index = state.turn;
      assert.equal(index, 0);
      state.pieces[0].y = 535;
      const out = playTurn(state, { index, offset: 0, power: 1, angle: Math.PI / 2 });
      assert.ok(out.events.some(e => e.type === "out" && e.index === 0));
      assert.deepEqual(out.state.score, [0, round]);
      assert.deepEqual(out.state.pieces.map(p => p.id), ids);
      state = out.state;
      if (round === 1) {
        assert.equal(state.winner, null);
        state = playTurn(state, { index: 1, offset: 0, power: 0.1, angle: 0 }).state;
      }
    }
    assert.equal(state.winner, 1);
  }
});
