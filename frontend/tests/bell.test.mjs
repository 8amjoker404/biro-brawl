import { test } from "node:test";
import assert from "node:assert/strict";
import { start, skipTurn, playTurn, restoreMatch } from "../src/game/competition.js";

test("bell review measures both scoring positions before the next desk is set", () => {
  const state = start();
  state.moves = 17;
  Object.assign(state.pieces[1], { x: 360, y: 380 });
  const result = skipTurn(state);
  assert.equal(result.roundWinner, 1);
  assert.equal(result.review[1].distance, 100);
  assert.equal(result.state.moves, 0);
  assert.notEqual(result.state.pieces[1].x, 360);
});

test("match point and a resumed last flick retain the same bell decision", () => {
  const state = start();
  state.moves = 17;
  state.score = [1, 1];
  const shot = { index: 0, angle: 0, power: 0.1, offset: 0 };
  const result = playTurn(state, shot);
  assert.deepEqual(restoreMatch({}, { state, shot }).movie.review, result.review);
  assert.ok(result.review[result.state.winner].distance < result.review[1 - result.state.winner].distance);
});

test("both pens falling on the last flick draws the round without scoring", () => {
  const state = start();
  state.moves = 17;
  state.score = [1, 1];
  Object.assign(state.pieces[0], { x: 725, y: 420, angle: Math.PI / 2 });
  Object.assign(state.pieces[1], { x: 810, y: 140, angle: Math.PI / 2 });
  const result = playTurn(state, { index: 0, angle: 0, power: 1, offset: 0 });
  assert.equal(result.doubleKnockout, true);
  assert.equal(result.roundWinner, null);
  assert.equal(result.state.winner, null);
  assert.deepEqual(result.state.score, [1, 1]);
  assert.equal(result.state.moves, 0);
  assert.equal(result.review, undefined);
});
