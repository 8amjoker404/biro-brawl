import test from "node:test";
import assert from "node:assert/strict";
import { fixedClock } from "../src/game/clock.js";
import { start, opponentLevel, playTurn } from "../src/game/competition.js";
import { playbackRate, shotFocus } from "../src/game/playback.js";

test("Adaptive eases off after misses and ramps up after sustained hits", () => {
  const s = start({ level: 4 });
  const player = s.stats[0];
  Object.assign(player, { shots: 1, hits: 3 });
  assert.equal(opponentLevel(s), 1);
  Object.assign(player, { shots: 4, hits: 0 });
  assert.equal(opponentLevel(s), 0);
  player.hits = 4;
  assert.equal(opponentLevel(s), 2);
  s.score[0]++;
  assert.equal(opponentLevel(s), 3);
  for (let level = 0; level < 4; level++)
    assert.equal(opponentLevel({ ...s, level }), level);
});

test("only deciding knockouts slow playback and focus fades after impact", () => {
  const movie = {
    events: [
      { type: "hit", tick: 2, speed: 8, target: 1 },
      { type: "out", tick: 25, index: 1 },
    ],
    state: { winner: null },
  };
  assert.equal(playbackRate(movie, 25), 1);
  movie.state.winner = 0;
  assert.equal(playbackRate(movie, 25), 0.52);
  assert.equal(playbackRate(movie, 25, true), 1);
  assert.equal(playbackRate(movie, 45), 1);
  assert.equal(shotFocus(movie, 14).index, 1);
  assert.ok(shotFocus(movie, 44).weight > shotFocus(movie, 14).weight);
  assert.equal(shotFocus(movie, 65), undefined);
  movie.replay = true;
  assert.equal(playbackRate(movie, 25), 0.72);
});

test("changing playback rate preserves the simulation timeline", () => {
  const advance = fixedClock(10000);
  let ticks = 0;
  const step = () => {
    ticks++;
  };
  advance(10100, step, 0.5);
  assert.equal(ticks, 3);
  advance(10200, step);
  assert.equal(ticks, 9);
});

test("a direct hit records a contact point for the impact burst", () => {
  const s = start({ kit: [0], foe: 0 });
  const out = playTurn(s, {
    index: 0,
    angle: -Math.PI / 2,
    offset: 0,
    power: 1,
  });
  const { x, y } = out.hitEvents[0].contact;
  assert.ok(Number.isFinite(x) && Number.isFinite(y));
});
